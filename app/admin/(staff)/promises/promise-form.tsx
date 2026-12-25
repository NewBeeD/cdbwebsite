"use client";

import { useActionState, useState } from "react";
import {
  Button,
  Checkbox,
  CheckboxGroup,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui";
import { VILLAGE_LABELS, type Village } from "@/lib/places";
import {
  PROMISE_LIMITS,
  PROMISE_STATUS_LABELS,
  PROMISE_STATUS_MEANINGS,
  type PromiseStatus,
} from "@/lib/promises";
import {
  Fieldset,
  Result,
  tickedOf,
  valueOf,
  type FormAction,
  type FormState,
} from "../_components/form-bits";
import { createPastPromise, createPromise, savePastPromise, savePromise } from "./actions";

const VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];

/** In the order a promise usually moves through them (the public list sorts differently). */
const STATUS_CHOICES: readonly PromiseStatus[] = [
  "not_started",
  "working_on_it",
  "advocating",
  "done",
  "changed",
];

function sentList(state: FormState, name: string, saved: readonly string[]): string[] {
  const sent = state.values?.[name];
  if (!state.values) return [...saved];
  if (sent === undefined) return [];
  return Array.isArray(sent) ? sent : [sent];
}

export type PromiseInitial = {
  id?: string;
  slug?: string;
  title: string;
  detail: string | null;
  planSlug: string | null;
  villages: Village[];
  syndicate: boolean;
  projectId: string | null;
  status: PromiseStatus;
  reason: string | null;
  position: number;
};

/** Add or change a promise. Changing the status, reason or words is recorded in public. */
export function PromiseForm({
  initial,
  plans,
  projects,
}: {
  initial: PromiseInitial;
  plans: readonly { slug: string; title: string }[];
  projects: readonly { id: string; name: string }[];
}) {
  const action: FormAction = initial.id ? savePromise : createPromise;
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <PromiseFields
      key={state.attempt ?? 0}
      state={state}
      run={run}
      pending={pending}
      initial={initial}
      plans={plans}
      projects={projects}
    />
  );
}

function PromiseFields({
  state,
  run,
  pending,
  initial,
  plans,
  projects,
}: {
  state: FormState;
  run: (form: FormData) => void;
  pending: boolean;
  initial: PromiseInitial;
  plans: readonly { slug: string; title: string }[];
  projects: readonly { id: string; name: string }[];
}) {
  const errors = state.fieldErrors ?? {};
  const [status, setStatus] = useState(valueOf(state, "status", initial.status) as PromiseStatus);
  const villages = sentList(state, "villages", initial.villages);
  return (
    <form action={run} className="flex flex-col gap-6">
      <Result state={state} />
      {initial.id ? <input type="hidden" name="promiseId" value={initial.id} /> : null}

      <Fieldset legend="The promise">
        <TextField
          name="title"
          label="The promise"
          hint="In the manifesto's own words. A change to the words shows in its public history."
          maxLength={PROMISE_LIMITS.title}
          defaultValue={valueOf(state, "title", initial.title)}
          error={errors.title}
          required
        />
        <TextAreaField
          name="detail"
          label="More words (optional)"
          hint="Where the manifesto says more about it."
          rows={3}
          maxLength={PROMISE_LIMITS.detail}
          defaultValue={valueOf(state, "detail", initial.detail)}
          error={errors.detail}
        />
        {initial.id ? (
          <p className="text-sm text-ink-muted">
            Web address: /plan/promises#promise-{initial.slug}. It never changes, so shared links
            keep working.
          </p>
        ) : (
          <TextField
            name="slug"
            label="Web address (optional)"
            hint="Made from the promise if left empty: small letters, numbers and dashes. It can't change later."
            maxLength={PROMISE_LIMITS.slug}
            defaultValue={valueOf(state, "slug", "")}
            error={errors.slug}
          />
        )}
      </Fieldset>

      <Fieldset legend="Where it belongs">
        <SelectField
          name="plan"
          label="Part of which plan"
          defaultValue={valueOf(state, "plan", initial.planSlug)}
          placeholder="Not part of a plan"
          options={plans.map((p) => ({ value: p.slug, label: p.title }))}
          error={errors.plan}
        />
        <CheckboxGroup
          legend="Villages (none ticked: the whole constituency)"
          error={errors.villages}
        >
          {VILLAGES.map((v) => (
            <Checkbox
              key={v}
              id={`village-${v}`}
              name="villages"
              value={v}
              label={v === "dublanc" ? "Dublanc (including Syndicate)" : VILLAGE_LABELS[v]}
              defaultChecked={villages.includes(v)}
            />
          ))}
        </CheckboxGroup>
        <Checkbox
          id="syndicate"
          name="syndicate"
          label="A Syndicate commitment"
          hint="Shown with a “Syndicate commitment” tag, in Syndicate's own list on Dublanc's page. Tick Dublanc too."
          defaultChecked={tickedOf(state, "syndicate", initial.syndicate)}
        />
        {errors.syndicate ? (
          <p className="text-sm font-semibold text-[var(--f-error-fg)]">{errors.syndicate}</p>
        ) : null}
        <SelectField
          name="projectId"
          label="The project that delivers it (optional)"
          defaultValue={valueOf(state, "projectId", initial.projectId)}
          placeholder="No project yet"
          options={projects.map((p) => ({ value: p.id, label: p.name }))}
          error={errors.projectId}
        />
        <TextField
          name="position"
          label="Order in its list"
          hint="Smaller numbers come first. The manifesto's promises go up in tens (100, 110, …)."
          type="number"
          inputMode="numeric"
          min={0}
          max={10000}
          defaultValue={valueOf(state, "position", String(initial.position))}
          error={errors.position}
          className="max-w-40"
        />
      </Fieldset>

      <Fieldset legend="Where it stands">
        <SelectField
          name="status"
          label="Status"
          hint={PROMISE_STATUS_MEANINGS[status]}
          value={status}
          onChange={(e) => setStatus(e.target.value as PromiseStatus)}
          options={STATUS_CHOICES.map((s) => ({ value: s, label: PROMISE_STATUS_LABELS[s] }))}
          error={errors.status}
        />
        <TextAreaField
          name="reason"
          label={status === "changed" ? "Why it changed" : "What has happened (optional)"}
          hint={
            status === "changed"
              ? "Required, and shown in public beside the status, always. Plain and honest."
              : "Shown in public beside the status, like “Letter sent to the Ministry, 12 Jan”."
          }
          rows={3}
          maxLength={PROMISE_LIMITS.reason}
          defaultValue={valueOf(state, "reason", initial.reason)}
          error={errors.reason}
          required={status === "changed"}
        />
      </Fieldset>

      <Button type="submit" loading={pending} className="self-start">
        {initial.id ? "Save" : "Add to the promise tracker"}
      </Button>
    </form>
  );
}

export type PastInitial = {
  id?: string;
  title: string;
  saidBy: string;
  saidOn: string;
  villages: Village[];
  sourceUrl: string | null;
  sourceDocumentId: string | null;
  sourceLabel: string;
  note: string | null;
};

/** Add or change an entry in the record. No source and date, no entry. */
export function PastPromiseForm({
  initial,
  documents,
}: {
  initial: PastInitial;
  documents: readonly { id: string; title: string }[];
}) {
  const action: FormAction = initial.id ? savePastPromise : createPastPromise;
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  const errors = state.fieldErrors ?? {};
  const villages = sentList(state, "villages", initial.villages);
  return (
    <form key={state.attempt ?? 0} action={run} className="flex flex-col gap-6">
      <Result state={state} />
      {initial.id ? <input type="hidden" name="pastId" value={initial.id} /> : null}
      <Fieldset legend="What was promised">
        <TextAreaField
          name="title"
          label="The promise"
          hint="As the source words it. Facts only: no opinion, no comment."
          rows={2}
          maxLength={PROMISE_LIMITS.pastTitle}
          defaultValue={valueOf(state, "title", initial.title)}
          error={errors.title}
          required
        />
        <TextField
          name="saidBy"
          label="Who made it"
          hint="An office or body, like “Government of Dominica, Budget address”."
          maxLength={PROMISE_LIMITS.saidBy}
          defaultValue={valueOf(state, "saidBy", initial.saidBy)}
          error={errors.saidBy}
          required
        />
        <TextField
          name="saidOn"
          type="date"
          label="When it was said"
          hint="The date in the source."
          defaultValue={valueOf(state, "saidOn", initial.saidOn)}
          error={errors.saidOn}
          required
          className="max-w-56"
        />
        <CheckboxGroup legend="Villages (none ticked: the whole constituency)">
          {VILLAGES.map((v) => (
            <Checkbox
              key={v}
              id={`past-village-${v}`}
              name="villages"
              value={v}
              label={v === "dublanc" ? "Dublanc (including Syndicate)" : VILLAGE_LABELS[v]}
              defaultChecked={villages.includes(v)}
            />
          ))}
        </CheckboxGroup>
      </Fieldset>

      <Fieldset
        legend="The source"
        hint="A web link, a public document from the site's files, or both. No source, no entry."
      >
        <TextField
          name="sourceLabel"
          label="What the source is"
          hint="Like “Budget address 2019, page 12” or “DBS Radio news, 3 March 2018”."
          maxLength={PROMISE_LIMITS.sourceLabel}
          defaultValue={valueOf(state, "sourceLabel", initial.sourceLabel)}
          error={errors.sourceLabel}
          required
        />
        <TextField
          name="sourceUrl"
          type="url"
          inputMode="url"
          label="Web link"
          hint="The whole link, starting with https://."
          maxLength={PROMISE_LIMITS.sourceUrl}
          defaultValue={valueOf(state, "sourceUrl", initial.sourceUrl)}
          error={errors.sourceUrl}
        />
        <SelectField
          name="sourceDocumentId"
          label="Or a public document"
          hint="Upload it first in News and events → Documents, and make it public."
          defaultValue={valueOf(state, "sourceDocumentId", initial.sourceDocumentId)}
          placeholder="No document"
          options={documents.map((d) => ({ value: d.id, label: d.title }))}
          error={errors.sourceDocumentId}
        />
      </Fieldset>

      <TextAreaField
        name="note"
        label="What has happened since (optional)"
        hint="Facts only, with a date where you have one, like “No work had started by Dec 2026”."
        rows={3}
        maxLength={PROMISE_LIMITS.note}
        defaultValue={valueOf(state, "note", initial.note)}
        error={errors.note}
      />
      <Button type="submit" loading={pending} className="self-start">
        {initial.id ? "Save" : "Add to the record"}
      </Button>
    </form>
  );
}
