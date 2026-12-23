"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Banner, Button, Checkbox, SelectField, TextField } from "@/components/ui";
import {
  PHOTO_PERMISSION_TEXT,
  PHOTO_STAGE_LABELS,
  PHOTO_STAGES,
  type FormValues,
} from "@/lib/content-admin";

// Small pieces shared by the content admin's forms (projects, posts, events, files).

/** What a content action answers. `attempt` remounts the form with the values kept. */
export type FormState = {
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: FormValues;
  attempt?: number;
};

export type FormAction = (prev: FormState, form: FormData) => Promise<FormState>;

export function Result({ state }: { state: FormState }) {
  if (state.error) return <Banner variant="error" title={state.error} />;
  if (state.message) return <Banner variant="success" title={state.message} />;
  if (state.fieldErrors && Object.keys(state.fieldErrors).length) {
    return <Banner variant="error" title="Some answers need another look. See the notes below." />;
  }
  return null;
}

/** The value to show in a box: what was just sent, else what is saved. */
export function valueOf(state: FormState, name: string, saved?: string | null): string {
  const sent = state.values?.[name];
  if (sent !== undefined) return Array.isArray(sent) ? (sent[0] ?? "") : sent;
  return saved ?? "";
}

/** Whether a checkbox should be ticked: as just sent, else as saved. */
export function tickedOf(state: FormState, name: string, saved: boolean, value = "on"): boolean {
  if (!state.values) return saved;
  const sent = state.values[name];
  return Array.isArray(sent) ? sent.includes(value) : sent === value;
}

export function Choice({
  name,
  value,
  checked,
  defaultChecked,
  onChange,
  label,
  hint,
  idPrefix = name,
}: {
  name: string;
  value: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (value: string) => void;
  label: ReactNode;
  hint?: ReactNode;
  idPrefix?: string;
}) {
  const id = `${idPrefix}-${value}`;
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border-2 border-rule-soft p-3 has-[:checked]:border-ink"
    >
      <input
        id={id}
        type="radio"
        name={name}
        value={value}
        {...(checked !== undefined ? { checked } : { defaultChecked })}
        onChange={() => onChange?.(value)}
        className="mt-0.5 size-6 shrink-0 accent-[var(--c-action)]"
      />
      <span>
        <span className="font-semibold">{label}</span>
        {hint ? <span className="block text-sm text-ink-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

export function Fieldset({
  legend,
  children,
  error,
  hint,
}: {
  legend: ReactNode;
  children: ReactNode;
  error?: string;
  hint?: ReactNode;
}) {
  return (
    <fieldset
      className="flex flex-col gap-4 rounded-md border-2 border-rule-soft p-4"
      aria-invalid={error ? true : undefined}
    >
      <legend className="px-1 text-lg font-bold">{legend}</legend>
      {hint ? <p className="-mt-2 text-sm text-ink-muted">{hint}</p> : null}
      {children}
      {error ? <p className="text-sm font-semibold text-[var(--f-error-fg)]">{error}</p> : null}
    </fieldset>
  );
}

export function FileInput({
  id,
  name,
  label,
  hint,
  accept,
  error,
  required,
}: {
  id: string;
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  accept: string;
  error?: string;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        name={name}
        type="file"
        accept={accept}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-invalid={error ? true : undefined}
        className="min-h-12 py-2"
        required={required}
      />
      {error ? <p className="text-sm font-semibold text-[var(--f-error-fg)]">{error}</p> : null}
    </div>
  );
}

export type ConsentOption = {
  id: string;
  subjectName: string;
  subjectIsMinor: boolean;
  givenBy: string;
  givenOn: string;
};

/**
 * The consent check before a photo of people goes public: pick a recorded photo permission,
 * or record a new one, and tick that everyone shown (a parent for any child) agreed.
 */
export function ConsentFields({
  state,
  consents,
  today,
  idPrefix,
}: {
  state: FormState;
  consents: readonly ConsentOption[];
  today: string;
  idPrefix: string;
}) {
  const errors = state.fieldErrors ?? {};
  const [choice, setChoice] = useState(valueOf(state, "consentChoice"));
  return (
    <div className="flex flex-col gap-4 rounded-md border-2 border-[var(--f-warning-rule)] p-4">
      <p className="font-bold">Consent check: people in this photo</p>
      <p className="text-sm text-ink-muted">
        A photo of people goes on the website only with their permission on record. For a child, a
        parent or guardian gives it. If someone later withdraws it, the photo comes down by itself.
      </p>
      <SelectField
        id={`${idPrefix}-consentChoice`}
        name="consentChoice"
        label="Whose permission covers this photo?"
        value={choice}
        onChange={(e) => setChoice(e.target.value)}
        placeholder="Choose a recorded permission"
        options={[
          ...consents.map((c) => ({
            value: c.id,
            label: `${c.subjectName}${c.subjectIsMinor ? ` (child; given by ${c.givenBy})` : ""}, ${c.givenOn}`,
          })),
          { value: "new", label: "Record a new permission now" },
        ]}
        error={errors.consentChoice}
      />
      {choice === "new" ? (
        <div className="flex flex-col gap-4">
          <TextField
            id={`${idPrefix}-consentSubject`}
            name="consentSubject"
            label="Names of the people shown"
            hint="Private: kept in the consent records, never shown on the website."
            defaultValue={valueOf(state, "consentSubject")}
            error={errors.consentSubject}
          />
          <Checkbox
            id={`${idPrefix}-consentMinor`}
            name="consentMinor"
            label="A child (under 18) is in the photo"
            defaultChecked={tickedOf(state, "consentMinor", false)}
          />
          <TextField
            id={`${idPrefix}-consentGivenBy`}
            name="consentGivenBy"
            label="Who gave permission"
            hint="For a child: the parent or guardian. For adults, leave empty if they gave it themselves."
            defaultValue={valueOf(state, "consentGivenBy")}
            error={errors.consentGivenBy}
          />
          <TextField
            id={`${idPrefix}-consentGivenOn`}
            name="consentGivenOn"
            type="date"
            label="Day permission was given"
            max={today}
            defaultValue={valueOf(state, "consentGivenOn", today)}
            error={errors.consentGivenOn}
          />
        </div>
      ) : null}
      <div>
        <Checkbox
          id={`${idPrefix}-permissionChecked`}
          name="permissionChecked"
          label={PHOTO_PERMISSION_TEXT}
          defaultChecked={tickedOf(state, "permissionChecked", false)}
          aria-invalid={errors.permissionChecked ? true : undefined}
        />
        {errors.permissionChecked ? (
          <p className="text-sm font-semibold text-[var(--f-error-fg)]">
            {errors.permissionChecked}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A photo's upload and details: the file (cleaned on the server: location and camera details
 * removed), caption, when, whether people are in it, and whether it goes public now. The
 * consent check appears when people are in it.
 */
export function PhotoFields({
  state,
  consents,
  today,
  idPrefix,
  withStage = false,
  requiredFile = true,
  fileLabel = "Photo",
}: {
  state: FormState;
  consents: readonly ConsentOption[];
  today: string;
  idPrefix: string;
  withStage?: boolean;
  requiredFile?: boolean;
  fileLabel?: string;
}) {
  const errors = state.fieldErrors ?? {};
  const [people, setPeople] = useState(valueOf(state, "showsPeople"));
  const [publish, setPublish] = useState(tickedOf(state, "publish", true));
  return (
    <div className="flex flex-col gap-4">
      <FileInput
        id={`${idPrefix}-photo`}
        name="photo"
        label={fileLabel}
        hint="JPEG, PNG or WebP, up to 10 MB. Its location and camera details are removed when it is saved."
        accept="image/*"
        error={errors.photo}
        required={requiredFile}
      />
      <TextField
        id={`${idPrefix}-caption`}
        name="caption"
        label="Caption (optional)"
        hint="What it shows, like “Floor poured, Bioche court”. Never name children."
        defaultValue={valueOf(state, "caption")}
        error={errors.caption}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {withStage ? (
          <SelectField
            id={`${idPrefix}-stage`}
            name="stage"
            label="When in the work"
            defaultValue={valueOf(state, "stage")}
            placeholder="Not sure"
            options={PHOTO_STAGES.map((s) => ({ value: s, label: PHOTO_STAGE_LABELS[s] }))}
          />
        ) : null}
        <TextField
          id={`${idPrefix}-takenOn`}
          name="takenOn"
          type="date"
          label="Day taken (optional)"
          max={today}
          defaultValue={valueOf(state, "takenOn")}
          error={errors.takenOn}
        />
      </div>
      <Fieldset legend="Can anyone be seen in the photo?" error={errors.showsPeople}>
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice
            name="showsPeople"
            idPrefix={`${idPrefix}-people`}
            value="no"
            checked={people === "no"}
            onChange={setPeople}
            label="No people"
            hint="Places, work and things only."
          />
          <Choice
            name="showsPeople"
            idPrefix={`${idPrefix}-people`}
            value="yes"
            checked={people === "yes"}
            onChange={setPeople}
            label="Yes, people can be seen"
            hint="Faces or anyone who could be recognised."
          />
        </div>
      </Fieldset>
      <Checkbox
        id={`${idPrefix}-publish`}
        name="publish"
        label="Show it on the website now"
        hint="Leave unticked to keep it private for now."
        checked={publish}
        onChange={(e) => setPublish(e.target.checked)}
      />
      {people === "yes" && publish ? (
        <ConsentFields state={state} consents={consents} today={today} idPrefix={idPrefix} />
      ) : null}
    </div>
  );
}

/** A delete button behind a "Delete…" disclosure, so one tap never deletes anything. */
export function DeleteForm({
  action,
  hidden,
  what,
  warning,
}: {
  action: FormAction;
  hidden: Record<string, string>;
  what: string;
  warning?: ReactNode;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-[var(--f-error-fg)]">
        Delete {what}…
      </summary>
      <form action={run} className="mt-2 flex flex-col gap-2">
        <Result state={state} />
        {Object.entries(hidden).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <p className="text-sm">
          {warning ?? "This can't be undone. The audit log keeps a record."}
        </p>
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          loading={pending}
          className="self-start"
        >
          Yes, delete {what}
        </Button>
      </form>
    </details>
  );
}

/** One button that runs an action with hidden fields and shows its answer. */
export function ActionButton({
  action,
  hidden,
  children,
  variant = "secondary",
}: {
  action: FormAction;
  hidden: Record<string, string>;
  children: ReactNode;
  variant?: "primary" | "secondary" | "quiet";
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <form action={run} className="flex flex-col gap-2">
      <Result state={state} />
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Button type="submit" variant={variant} size="sm" loading={pending} className="self-start">
        {children}
      </Button>
    </form>
  );
}
