"use client";

import { useActionState, useState } from "react";
import { Banner, Button, TextAreaField, TextField } from "@/components/ui";
import { formatEcCents } from "@/lib/money";
import { parseAmount } from "@/lib/money-entry";
import { correctEntry, type MoneyFormState } from "../actions";

/**
 * "What should it have been?" The difference becomes a new, linked entry that waits for
 * approval like any other. 0 cancels the entry (for one entered twice or by mistake).
 */
export function CorrectionForm({
  entryId,
  currentCents,
  today,
}: {
  entryId: string;
  currentCents: number;
  today: string;
}) {
  const [state, action, pending] = useActionState<MoneyFormState, FormData>(correctEntry, {});
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const [correct, setCorrect] = useState(v.correctAmount ?? "");
  const cents = parseAmount(correct);
  const adjustment = cents === null ? null : cents - currentCents;

  return (
    <form key={state.attempt ?? 0} action={action} className="flex max-w-xl flex-col gap-5">
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      <input type="hidden" name="entryId" value={entryId} />
      <TextField
        name="correctAmount"
        label="The right amount in EC$"
        hint={`The books show ${formatEcCents(currentCents)} now. Enter 0 to cancel the entry.`}
        inputMode="decimal"
        autoComplete="off"
        value={correct}
        onChange={(ev) => setCorrect(ev.target.value)}
        required
        error={e.correctAmount}
        className="max-w-60"
      />
      <p aria-live="polite" className="font-semibold" data-testid="adjustment">
        {adjustment !== null && adjustment !== 0
          ? `The correction entry will be ${formatEcCents(adjustment)}.`
          : null}
      </p>
      <TextAreaField
        name="reason"
        label="What was wrong"
        hint="Shown in public with the correction. E.g. “Receipt says EC$275, not EC$320”."
        rows={2}
        maxLength={300}
        defaultValue={v.reason}
        required
        error={e.reason}
      />
      <TextField
        name="occurredOn"
        type="date"
        label="Date of the correction"
        max={today}
        defaultValue={v.occurredOn ?? today}
        error={e.occurredOn}
        className="max-w-60"
      />
      <Button type="submit" loading={pending} className="self-start">
        Save the correction (it waits for approval)
      </Button>
    </form>
  );
}
