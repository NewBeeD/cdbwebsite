"use client";

import { useActionState } from "react";
import { startCheckout, type CheckoutState } from "@/app/(site)/donate/actions";
import { Banner, Button, TextField } from "@/components/ui";

/** Shown only while online giving is switched on (FEATURE_ONLINE_PAYMENTS). */
export function OnlineGiftForm({
  forValue,
  providerLabel,
}: {
  forValue: string;
  providerLabel: string;
}) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(startCheckout, {});
  return (
    <form action={action} className="mt-3 flex max-w-sm flex-col gap-4">
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      <input type="hidden" name="for" value={forValue} />
      <TextField
        name="amount"
        label="Amount in EC$"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={state.amount}
        required
      />
      <Button type="submit" loading={pending} className="self-start">
        Continue to {providerLabel}
      </Button>
    </form>
  );
}
