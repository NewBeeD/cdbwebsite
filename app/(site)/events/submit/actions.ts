"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { clientIp, isHoneypotTripped } from "@/lib/contact";
import { senderHash } from "@/lib/contact.server";
import { parseEventSubmission, type SubmitField, type SubmitValues } from "@/lib/event-submit";
import { checkSubmitRate, notifySubmission, saveSubmission } from "@/lib/event-submit.server";
import { TURNSTILE_FIELD, turnstileConfig, verifyTurnstile } from "@/lib/turnstile";

export type SubmitState = {
  sent?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<SubmitField, string>>;
  values?: SubmitValues;
};

/**
 * Save a submitted event, hidden until staff approve it, then tell staff after the reply.
 * Spam checks as on the contact form: the honeypot (bots get a fake "sent"), Turnstile if
 * it is on, then the rate limit per sender and for everyone.
 */
export async function submitEvent(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  if (isHoneypotTripped(form)) return { sent: true };

  const parsed = parseEventSubmission(form);
  if (!parsed.ok) return { fieldErrors: parsed.errors, values: parsed.values };
  const values = Object.fromEntries(
    [...form.entries()].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v)]),
  ) as SubmitValues;

  const ip = clientIp(await headers());
  const turnstile = turnstileConfig();
  if (
    turnstile.enabled &&
    !(await verifyTurnstile(turnstile.secret, form.get(TURNSTILE_FIELD), ip))
  ) {
    return {
      values,
      error: "The robot check didn't work. Please tick it again, then press Send the event.",
    };
  }

  const hash = senderHash(ip);
  let id: string;
  try {
    const verdict = await checkSubmitRate(hash);
    if (verdict !== "ok") {
      return {
        values,
        error:
          verdict === "busy"
            ? "Lots of events are arriving just now. Please try again in an hour."
            : "You have sent in several events in a short while. Please wait a little, or send the rest through the contact form.",
      };
    }
    ({ id } = await saveSubmission(parsed.value, hash));
  } catch (error) {
    console.error("Events: could not save a submission", error);
    return {
      values,
      error: "Your event couldn't be sent just now. Please try again in a few minutes.",
    };
  }

  const submission = parsed.value;
  after(() => notifySubmission(id, submission));
  return { sent: true };
}
