"use client";

import { useActionState, useState } from "react";
import { Button, Checkbox, SelectField, TextAreaField, TextField } from "@/components/ui";
import type { IssueAdminRow } from "@/lib/get-involved.server";
import {
  ISSUE_KIND_LABELS,
  ISSUE_KINDS,
  ISSUE_LIMITS,
  ISSUE_STATUS_LABELS,
  ISSUE_STATUS_MEANINGS,
  ISSUE_STATUSES,
  NOTE_NEEDED,
  PHOTO_CHECK_TEXT,
  type IssueStatus,
} from "@/lib/issues";
import {
  Choice,
  Fieldset,
  Result,
  tickedOf,
  valueOf,
  type FormState,
} from "../_components/form-bits";
import { saveIssue } from "./actions";

/** Tidy the words, choose the status (with its public note), publish, show the photo. */
export function IssueForm({
  issue,
  projects,
}: {
  issue: IssueAdminRow;
  projects: readonly { id: string; name: string }[];
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(saveIssue, {});
  return (
    <Fields
      key={state.attempt ?? 0}
      issue={issue}
      projects={projects}
      state={state}
      run={run}
      pending={pending}
    />
  );
}

function Fields({
  issue,
  projects,
  state,
  run,
  pending,
}: {
  issue: IssueAdminRow;
  projects: readonly { id: string; name: string }[];
  state: FormState;
  run: (form: FormData) => void;
  pending: boolean;
}) {
  const errors = state.fieldErrors ?? {};
  const [status, setStatus] = useState(valueOf(state, "status", issue.status) as IssueStatus);
  const needsNote = NOTE_NEEDED.includes(status);
  return (
    <form action={run} className="flex max-w-2xl flex-col gap-5" noValidate>
      <Result state={state} />
      <input type="hidden" name="issueNumber" value={issue.number} />
      <SelectField
        name="kind"
        label="Kind of problem"
        options={ISSUE_KINDS.map((k) => ({ value: k, label: ISSUE_KIND_LABELS[k] }))}
        defaultValue={valueOf(state, "kind", issue.kind)}
        error={errors.kind}
      />
      <TextField
        name="place"
        label="Where"
        maxLength={ISSUE_LIMITS.place}
        defaultValue={valueOf(state, "place", issue.place)}
        error={errors.place}
      />
      <TextAreaField
        name="description"
        label="Description"
        hint="Shown in public. Take out any person's name, number or home address."
        rows={5}
        maxLength={ISSUE_LIMITS.description}
        defaultValue={valueOf(state, "description", issue.description)}
        error={errors.description}
      />

      <Fieldset legend="Status" error={errors.status}>
        <div className="grid gap-2 sm:grid-cols-2">
          {ISSUE_STATUSES.map((s) => (
            <Choice
              key={s}
              name="status"
              value={s}
              checked={status === s}
              onChange={(v) => setStatus(v as IssueStatus)}
              label={ISSUE_STATUS_LABELS[s]}
              hint={ISSUE_STATUS_MEANINGS[s]}
            />
          ))}
        </div>
        <TextAreaField
          name="statusNote"
          label={
            status === "passed_on"
              ? "Who it was passed to, and when"
              : status === "closed"
                ? "Why it is closed"
                : "Note for the public (optional)"
          }
          hint="Shown in public under the status. Name offices, not people: “Letter to the Ministry of Public Works, 12 Jan”."
          rows={2}
          maxLength={ISSUE_LIMITS.statusNote}
          defaultValue={valueOf(state, "statusNote", issue.statusNote)}
          error={errors.statusNote}
          required={needsNote}
        />
      </Fieldset>

      <SelectField
        name="projectId"
        label="Part of a project (optional)"
        options={projects.map((p) => ({ value: p.id, label: p.name }))}
        placeholder="No project"
        defaultValue={valueOf(state, "projectId", issue.projectId)}
        error={errors.projectId}
      />

      <Fieldset legend="Publishing">
        <Checkbox
          name="published"
          label="Show it on the public Issues list"
          defaultChecked={tickedOf(state, "published", issue.published)}
        />
        {issue.photoPath ? (
          <div className="flex flex-col gap-2">
            <Checkbox
              name="photoPublic"
              label="Show the photo with it"
              defaultChecked={tickedOf(state, "photoPublic", issue.photoPublic)}
            />
            {errors.photoPublic ? (
              <p className="text-sm font-semibold text-[var(--f-error-fg)]">{errors.photoPublic}</p>
            ) : null}
            <Checkbox
              name="photoChecked"
              label={PHOTO_CHECK_TEXT}
              defaultChecked={tickedOf(state, "photoChecked", issue.photoPublic)}
            />
            {errors.photoChecked ? (
              <p className="text-sm font-semibold text-[var(--f-error-fg)]">
                {errors.photoChecked}
              </p>
            ) : null}
          </div>
        ) : null}
      </Fieldset>

      <Button type="submit" loading={pending} className="self-start">
        Save
      </Button>
    </form>
  );
}
