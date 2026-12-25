"use server";

import { redirect } from "next/navigation";
import { isHoneypotTripped } from "@/lib/contact";
import { isToken, parseStopContact, SUBSCRIPTION_PATH } from "@/lib/news";
import { confirmByToken, stopByContact, stopByToken } from "@/lib/news.server";

/**
 * The buttons behind the links in a sign-up email. A link only opens the page; the change
 * needs the press (mail scanners open links, but don't press buttons). The page then says
 * what happened, from ?done=.
 */
export async function changeSubscription(form: FormData): Promise<void> {
  const token = form.get("token");
  const what = form.get("do");
  let done: string;
  if (!isToken(token)) {
    done = "unknown";
  } else {
    try {
      done = what === "stop" ? await stopByToken(token) : await confirmByToken(token);
    } catch (error) {
      console.error("News sign-up: could not change a subscription", error);
      done = "error";
    }
  }
  redirect(`${SUBSCRIPTION_PATH}?done=${done}`);
}

/** The general stop form (no link secret): stop whatever sign-up has this address or number. */
export async function stopByTyping(form: FormData): Promise<void> {
  if (isHoneypotTripped(form)) redirect(`${SUBSCRIPTION_PATH}?done=stopped`);
  const parsed = parseStopContact(String(form.get("contact") ?? ""));
  if (!parsed) redirect(`${SUBSCRIPTION_PATH}?do=stop&problem=1`);
  try {
    await stopByContact(parsed.channel, parsed.contact);
  } catch (error) {
    console.error("News sign-up: could not stop by address", error);
    redirect(`${SUBSCRIPTION_PATH}?done=error`);
  }
  redirect(`${SUBSCRIPTION_PATH}?done=stopped`);
}
