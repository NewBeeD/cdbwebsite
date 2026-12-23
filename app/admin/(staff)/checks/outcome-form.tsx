"use client";

import { useActionState, useState } from "react";
import { Button, TextAreaField } from "@/components/ui";
import { CHECK_LIMITS, CHECK_OUTCOMES, OUTCOME_LABELS, type CheckOutcome } from "@/lib/emergency";
import { Choice, Fieldset, Result, valueOf, type FormState } from "../_components/form-bits";
import { recordCheckOutcome } from "./actions";

/** What the volunteer found: safe, needs help (say what), or not reached yet. */
export function OutcomeForm({
  id,
  outcome,
  outcomeNote,
}: {
  id: string;
  outcome: CheckOutcome | null;
  outcomeNote: string | null;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(recordCheckOutcome, {});
  return (
    <Fields
      key={state.attempt ?? 0}
      id={id}
      state={state}
      run={run}
      pending={pending}
      outcome={outcome}
      outcomeNote={outcomeNote}
    />
  );
}

function Fields({
  id,
  state,
  run,
  pending,
  outcome,
  outcomeNote,
}: {
  id: string;
  state: FormState;
  run: (form: FormData) => void;
  pending: boolean;
  outcome: CheckOutcome | null;
  outcomeNote: string | null;
}) {
  const errors = state.fieldErrors ?? {};
  const [chosen, setChosen] = useState(valueOf(state, "outcome", outcome));
  return (
    <form action={run} className="flex flex-col gap-3">
      <Result state={state} />
      <input type="hidden" name="requestId" value={id} />
      <Fieldset legend="What did you find?" error={errors.outcome}>
        <div className="grid gap-2 sm:grid-cols-3">
          {CHECK_OUTCOMES.map((o) => (
            <Choice
              key={o}
              name="outcome"
              idPrefix={`outcome-${id}`}
              value={o}
              checked={chosen === o}
              onChange={setChosen}
              label={OUTCOME_LABELS[o]}
            />
          ))}
        </div>
        <TextAreaField
          id={`outcomeNote-${id}`}
          name="outcomeNote"
          label={chosen === "needs_help" ? "What help do they need?" : "Note (optional)"}
          hint="Private. What the family should hear, or what the next volunteer should know."
          rows={2}
          maxLength={CHECK_LIMITS.note}
          defaultValue={valueOf(state, "outcomeNote", outcomeNote)}
          error={errors.outcomeNote}
          required={chosen === "needs_help"}
        />
      </Fieldset>
      <Button type="submit" size="sm" loading={pending} className="self-start">
        Save what you found
      </Button>
    </form>
  );
}
