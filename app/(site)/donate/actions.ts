"use server";

import { redirect } from "next/navigation";
import { getGivingProjects } from "@/lib/donate.server";
import { ONLINE_GIFT_LIMITS, parseDonateChoice, parseGiftAmount } from "@/lib/donate";
import { formatEcCents } from "@/lib/money";
import { onlinePayments, type DonationTarget } from "@/lib/payments";
import { absoluteUrl } from "@/lib/site";

export type CheckoutState = { error?: string; amount?: string };

/**
 * Start an online gift with the chosen provider. Checks the flag again on the server:
 * a form posted while online giving is off does nothing.
 */
export async function startCheckout(_prev: CheckoutState, form: FormData): Promise<CheckoutState> {
  const online = onlinePayments();
  if (!online.enabled)
    return { error: "Online giving isn't open yet. Please use a bank transfer or cash." };

  const rawAmount = typeof form.get("amount") === "string" ? String(form.get("amount")) : "";
  const amountCents = parseGiftAmount(rawAmount);
  if (
    amountCents === null ||
    amountCents < ONLINE_GIFT_LIMITS.minCents ||
    amountCents > ONLINE_GIFT_LIMITS.maxCents
  ) {
    return {
      amount: rawAmount,
      error: `Enter an amount in EC$ between ${formatEcCents(ONLINE_GIFT_LIMITS.minCents, { whole: true })} and ${formatEcCents(ONLINE_GIFT_LIMITS.maxCents, { whole: true })}, like 50.`,
    };
  }

  const forValue = form.get("for");
  const choice = parseDonateChoice(
    typeof forValue === "string" ? forValue : undefined,
    await getGivingProjects(),
  );
  const target: DonationTarget =
    choice.kind === "campaign"
      ? { kind: "campaign" }
      : { kind: "project", slug: choice.project.slug, name: choice.project.name };

  let redirectUrl: string;
  try {
    ({ redirectUrl } = await online.provider.createCheckout({
      target,
      amountCents,
      currency: "XCD",
      recurring: "once",
      returnUrl: absoluteUrl("/donate?thanks=1"),
    }));
  } catch (error) {
    console.error("Donate: the payment provider refused to start a checkout", error);
    return {
      amount: rawAmount,
      error: "The payment page couldn't be opened just now. Nothing was charged. Please try again.",
    };
  }
  redirect(redirectUrl);
}
