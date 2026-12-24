"use client";

import { useActionState, useState } from "react";
import { Banner, Button, TextAreaField, TextField } from "@/components/ui";
import { CompletedIcon } from "@/components/ui/icons";
import { formatEcCents } from "@/lib/money";
import { parseAmount } from "@/lib/money-entry";
import {
  checkReconciliation,
  prepareReconciliation,
  type MoneyFormState,
  type SimpleState,
} from "../actions";

/** Step 1 of a bank check: the statement's closing balance against the book balance. */
export function PrepareForm({
  bucket,
  month,
  bookCents,
}: {
  bucket: string;
  /** "YYYY-MM" */
  month: string;
  bookCents: number;
}) {
  const [state, action, pending] = useActionState<MoneyFormState, FormData>(
    prepareReconciliation,
    {},
  );
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const [bank, setBank] = useState(v.bankBalance ?? "");
  const bankCents = parseAmount(bank, { allowNegative: true });
  const difference = bankCents === null ? null : bankCents - bookCents;

  return (
    <form key={state.attempt ?? 0} action={action} className="flex max-w-xl flex-col gap-5">
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      <input type="hidden" name="bucket" value={bucket} />
      <input type="hidden" name="month" value={month} />
      <p>
        Book balance at the end of the month (approved entries only):{" "}
        <strong data-testid="book-balance">{formatEcCents(bookCents)}</strong>
      </p>
      <TextField
        name="bankBalance"
        label="Closing balance on the bank statement, in EC$"
        inputMode="decimal"
        autoComplete="off"
        value={bank}
        onChange={(ev) => setBank(ev.target.value)}
        required
        error={e.bankBalance}
        className="max-w-60"
      />
      <p aria-live="polite" className="font-semibold">
        {difference === null ? null : difference === 0 ? (
          <>
            <CompletedIcon size={18} className="mr-1 inline-block align-[-0.2em]" />
            The bank and the books match.
          </>
        ) : (
          `Difference (bank − books): ${formatEcCents(difference)}. Explain it below.`
        )}
      </p>
      <TextAreaField
        name="explanation"
        label={difference ? "Why they differ (required)" : "Notes (optional)"}
        hint="Shown in public with the month. E.g. “Bank interest of EC$1.20 not yet entered”."
        rows={3}
        defaultValue={v.explanation}
        error={e.explanation}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="statement" className="font-semibold">
          The bank statement (PDF or photo; private, never public)
        </label>
        <input
          id="statement"
          name="statement"
          type="file"
          accept="application/pdf,image/*"
          className="min-h-12 py-2"
        />
      </div>
      <Button type="submit" loading={pending} className="self-start">
        Save for a second person to check
      </Button>
    </form>
  );
}

/** Step 2: a different person checks it against the statement. */
export function CheckButton({ draftId, label }: { draftId: string; label: string }) {
  const [state, action, pending] = useActionState<SimpleState, FormData>(checkReconciliation, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      {state.message ? <Banner variant="success" title={state.message} /> : null}
      {state.message ? null : (
        <>
          <input type="hidden" name="draftId" value={draftId} />
          <Button type="submit" size="sm" loading={pending} className="self-start">
            {label}
          </Button>
        </>
      )}
    </form>
  );
}
