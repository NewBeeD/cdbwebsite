import { describe, expect, it } from "vitest";
import { onlinePayments, type PaymentProvider } from "./payments";

const fake: PaymentProvider = {
  id: "fake",
  label: "SAMPLE provider",
  currencies: ["XCD"],
  createCheckout: async () => ({ redirectUrl: "https://pay.example.test/1" }),
};

describe("onlinePayments", () => {
  it("is off unless the flag says true", () => {
    expect(onlinePayments({}, [fake])).toEqual({ enabled: false, reason: "flag-off" });
    expect(
      onlinePayments({ FEATURE_ONLINE_PAYMENTS: "false", PAYMENT_PROVIDER: "fake" }, [fake]),
    ).toEqual({ enabled: false, reason: "flag-off" });
  });

  it("stays off with the flag on but no known provider", () => {
    expect(onlinePayments({ FEATURE_ONLINE_PAYMENTS: "true" }, [fake])).toEqual({
      enabled: false,
      reason: "no-provider",
    });
    expect(
      onlinePayments({ FEATURE_ONLINE_PAYMENTS: "true", PAYMENT_PROVIDER: "other" }, [fake]),
    ).toMatchObject({ enabled: false });
  });

  it("uses the named provider when the flag is on", () => {
    expect(
      onlinePayments({ FEATURE_ONLINE_PAYMENTS: " TRUE ", PAYMENT_PROVIDER: "fake" }, [fake]),
    ).toEqual({ enabled: true, provider: fake });
  });

  it("has no real provider registered yet, so the site is off by default", () => {
    expect(
      onlinePayments({ FEATURE_ONLINE_PAYMENTS: "true", PAYMENT_PROVIDER: "stripe" }),
    ).toMatchObject({ enabled: false, reason: "no-provider" });
  });
});
