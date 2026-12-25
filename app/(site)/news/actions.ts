"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { clientIp, isHoneypotTripped } from "@/lib/contact";
import { senderHash } from "@/lib/contact.server";
import { parseSignup, type SignupChannel, type SignupField, type SignupValues } from "@/lib/news";
import { checkSignupRate, saveSignup, sendConfirmation } from "@/lib/news.server";
import { TURNSTILE_FIELD, turnstileConfig, verifyTurnstile } from "@/lib/turnstile";

export type SignupState = {
  /** Set once saved (or already on the list: the reply is the same, on purpose). */
  done?: SignupChannel;
  error?: string;
  fieldErrors?: Partial<Record<SignupField, string>>;
  values?: SignupValues;
};

/**
 * Save a news sign-up with its consent. Spam checks as on the contact form: the honeypot
 * (bots get a fake "done"), Turnstile if it is on, then the rate limit. An email sign-up
 * gets a confirmation link, sent after the reply.
 */
export async function signUp(_prev: SignupState, form: FormData): Promise<SignupState> {
  if (isHoneypotTripped(form)) return { done: "email" };

  const parsed = parseSignup(form);
  if (!parsed.ok) return { fieldErrors: parsed.errors, values: parsed.values };
  const values: SignupValues = {
    channel: parsed.value.channel,
    email: parsed.value.channel === "email" ? parsed.value.contact : "",
    phone: parsed.value.channel === "whatsapp" ? String(form.get("phone") ?? "") : "",
    name: parsed.value.name ?? "",
    village: parsed.value.village ?? "",
    consent: "yes",
  };

  const ip = clientIp(await headers());
  const turnstile = turnstileConfig();
  if (
    turnstile.enabled &&
    !(await verifyTurnstile(turnstile.secret, form.get(TURNSTILE_FIELD), ip))
  ) {
    return {
      values,
      error: "The robot check didn't work. Please tick it again, then press Sign up.",
    };
  }

  const hash = senderHash(ip);
  let token: string | null;
  try {
    const verdict = await checkSignupRate(hash);
    if (verdict !== "ok") {
      return {
        values,
        error:
          verdict === "busy"
            ? "Lots of people are signing up just now. Please try again in an hour."
            : "You have signed up several times in a short while. Please wait a little.",
      };
    }
    ({ token } = await saveSignup(parsed.value, hash));
  } catch (error) {
    console.error("News: could not save a sign-up", error);
    return {
      values,
      error: "Your sign-up couldn't be saved just now. Please try again in a few minutes.",
    };
  }

  if (token) {
    const to = parsed.value.contact;
    after(() => sendConfirmation(to, token));
  }
  return { done: parsed.value.channel };
}
