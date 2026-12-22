/**
 * Online giving, behind a feature flag. The payment provider isn't chosen yet (plan,
 * "Things to check before you go live"), so the Donate page talks to this interface only.
 * To add one: write a PaymentProvider, register it in PROVIDERS, then set
 * FEATURE_ONLINE_PAYMENTS=true and PAYMENT_PROVIDER=<its id>. Until then the page shows
 * bank transfer and cash with a receipt, and says online giving is coming.
 *
 * Whatever the provider, a gift paid online is still entered in the books by the
 * treasurer and approved by a second person before it shows on Every Dollar.
 */

export type DonationTarget = { kind: "campaign" } | { kind: "project"; slug: string; name: string };

export type CheckoutRequest = {
  target: DonationTarget;
  /** EC$ cents. */
  amountCents: number;
  /** ISO 4217, e.g. XCD, USD. */
  currency: string;
  /** Monthly gifts come later; the interface already allows them. */
  recurring: "once" | "monthly";
  /** Where the provider sends the donor afterwards. */
  returnUrl: string;
};

export type PaymentProvider = {
  /** Short id used in PAYMENT_PROVIDER, e.g. "stripe". */
  id: string;
  /** Shown to donors, e.g. "Card (via Stripe)". */
  label: string;
  /** Currencies it can take, ISO 4217. */
  currencies: readonly string[];
  /** Start a payment; returns the provider's page to send the donor to. */
  createCheckout(request: CheckoutRequest): Promise<{ redirectUrl: string }>;
};

/** Registered providers. None yet: TODO when the provider is chosen. */
const PROVIDERS: readonly PaymentProvider[] = [];

type Env = Record<string, string | undefined>;

export type OnlinePayments =
  | { enabled: false; reason: "flag-off" | "no-provider" }
  | { enabled: true; provider: PaymentProvider };

/** Is online giving switched on, and with which provider? */
export function onlinePayments(
  env: Env = process.env,
  providers: readonly PaymentProvider[] = PROVIDERS,
): OnlinePayments {
  if (env.FEATURE_ONLINE_PAYMENTS?.trim().toLowerCase() !== "true") {
    return { enabled: false, reason: "flag-off" };
  }
  const id = env.PAYMENT_PROVIDER?.trim().toLowerCase();
  const provider = providers.find((p) => p.id === id);
  return provider ? { enabled: true, provider } : { enabled: false, reason: "no-provider" };
}
