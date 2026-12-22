"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import {
  clientIp,
  isHoneypotTripped,
  parseContactForm,
  type ContactInput,
  type ContactValues,
} from "@/lib/contact";
import { checkRate, notifyAdmin, saveContactMessage, senderHash } from "@/lib/contact.server";
import { TURNSTILE_FIELD, turnstileConfig, verifyTurnstile } from "@/lib/turnstile";

export type ContactState = {
  sent?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<keyof ContactInput, string>>;
  values?: ContactValues;
};

/**
 * Save a contact message, then email the admin after the reply is sent. Spam checks in
 * order: the honeypot (bots get a fake "sent"), Turnstile if it is switched on, then the
 * rate limit per sender and for everyone.
 */
export async function sendMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  if (isHoneypotTripped(form)) return { sent: true };

  const parsed = parseContactForm(form);
  if (!parsed.ok) return { fieldErrors: parsed.errors, values: parsed.values };
  const values: ContactValues = Object.fromEntries(
    Object.entries(parsed.value).map(([k, v]) => [k, v === null ? "" : String(v)]),
  );

  const ip = clientIp(await headers());

  const turnstile = turnstileConfig();
  if (
    turnstile.enabled &&
    !(await verifyTurnstile(turnstile.secret, form.get(TURNSTILE_FIELD), ip))
  ) {
    return {
      values,
      error: "The robot check didn't work. Please tick it again, then press Send.",
    };
  }

  const hash = senderHash(ip);
  let id: string;
  try {
    const verdict = await checkRate(hash);
    if (verdict === "slow-down") {
      return {
        values,
        error:
          "You have sent several messages in a short time. Please wait a little, or reach us on WhatsApp.",
      };
    }
    if (verdict === "busy") {
      return {
        values,
        error:
          "Lots of messages are arriving just now. Please try again in an hour, or reach us on WhatsApp.",
      };
    }
    id = await saveContactMessage(parsed.value, hash);
  } catch (error) {
    console.error("Contact: could not save a message", error);
    return {
      values,
      error: "Your message couldn't be sent just now. Please try again in a few minutes.",
    };
  }

  after(() => notifyAdmin(id, parsed.value));
  return { sent: true };
}
