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
import { DB_PROJECT_STATUSES, projectStatusLabel } from "@/lib/content-admin";
import { BUCKET_LABELS, BUCKETS, VILLAGES } from "@/lib/money-entry";
import { VILLAGE_LABELS } from "@/lib/places";
import { Fieldset, Result, tickedOf, valueOf, type FormState } from "../../_components/form-bits";
import { createProject, updateProject } from "../actions";

export type ProjectFormInitial = {
  id: string;
  name: string;
  slug: string;
  villages: string[];
  place: string | null;
  planSlug: string | null;
  status: string;
  holdReason: string | null;
  summary: string;
  problem: string | null;
  beneficiaries: string | null;
  budget: string;
  bucket: string;
  startOn: string | null;
  expectedFinishOn: string | null;
  finishedOn: string | null;
  leadId: string | null;
  isSample: boolean;
};

/**
 * A project's details. Progress is never typed here: it comes from the milestones below.
 * Status "on hold" asks for the reason, which is always shown in public.
 */
export function ProjectForm({
  initial,
  plans,
  leads,
}: {
  initial: ProjectFormInitial | null;
  plans: readonly { slug: string; title: string }[];
  leads: readonly { id: string; displayName: string; active: boolean }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    initial ? updateProject : createProject,
    {},
  );
  return (
    <Fields
      key={state.attempt ?? 0}
      state={state}
      action={action}
      pending={pending}
      initial={initial}
      plans={plans}
      leads={leads}
    />
  );
}

function Fields({
  state,
  action,
  pending,
  initial,
  plans,
  leads,
}: {
  state: FormState;
  action: (form: FormData) => void;
  pending: boolean;
  initial: ProjectFormInitial | null;
  plans: readonly { slug: string; title: string }[];
  leads: readonly { id: string; displayName: string; active: boolean }[];
}) {
  const errors = state.fieldErrors ?? {};
  const [status, setStatus] = useState(valueOf(state, "status", initial?.status ?? "idea"));
  const sentVillages = state.values?.villages;
  const villages = sentVillages
    ? Array.isArray(sentVillages)
      ? sentVillages
      : [sentVillages]
    : (initial?.villages ?? []);

  return (
    <form action={action} className="flex flex-col gap-6">
      <Result state={state} />
      {initial ? <input type="hidden" name="projectId" value={initial.id} /> : null}

      <Fieldset legend="What it is">
        <TextField
          name="name"
          label="Project name"
          hint="Short and plain, like “Bioche basketball court”."
          defaultValue={valueOf(state, "name", initial?.name)}
          error={errors.name}
          required
        />
        <TextField
          name="slug"
          label="Web address (optional)"
          hint={
            initial
              ? "Changing it breaks links people have already shared. Leave it unless it is wrong."
              : "Made from the name if left empty: small letters, numbers and dashes."
          }
          defaultValue={valueOf(state, "slug", initial?.slug)}
          error={errors.slug}
        />
        <TextAreaField
          name="summary"
          label="Summary"
          hint="One or two sentences for the project card."
          rows={3}
          defaultValue={valueOf(state, "summary", initial?.summary)}
          error={errors.summary}
          required
        />
        <TextAreaField
          name="problem"
          label="The problem it solves (optional)"
          rows={3}
          defaultValue={valueOf(state, "problem", initial?.problem)}
          error={errors.problem}
        />
        <TextAreaField
          name="beneficiaries"
          label="Who benefits (optional)"
          rows={2}
          defaultValue={valueOf(state, "beneficiaries", initial?.beneficiaries)}
          error={errors.beneficiaries}
        />
        <SelectField
          name="planSlug"
          label="Part of which plan"
          defaultValue={valueOf(state, "planSlug", initial?.planSlug)}
          placeholder="Not part of a plan"
          options={plans.map((p) => ({ value: p.slug, label: p.title }))}
          error={errors.planSlug}
        />
      </Fieldset>

      <Fieldset legend="Where">
        <CheckboxGroup legend="Villages" error={errors.villages}>
          {VILLAGES.map((v) => (
            <Checkbox
              key={v}
              id={`village-${v}`}
              name="villages"
              value={v}
              label={VILLAGE_LABELS[v]}
              defaultChecked={villages.includes(v)}
            />
          ))}
        </CheckboxGroup>
        <TextField
          name="place"
          label="Exact spot (optional)"
          hint="Like “Syndicate” or “Bioche playing field”."
          defaultValue={valueOf(state, "place", initial?.place)}
          error={errors.place}
        />
      </Fieldset>

      <Fieldset legend="Status and dates">
        <SelectField
          name="status"
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={DB_PROJECT_STATUSES.map((s) => ({ value: s, label: projectStatusLabel(s) }))}
          error={errors.status}
        />
        {status === "on_hold" ? (
          <TextAreaField
            name="holdReason"
            label="Why it is on hold"
            hint="Shown in public beside the status, always."
            rows={2}
            defaultValue={valueOf(state, "holdReason", initial?.holdReason)}
            error={errors.holdReason}
            required
          />
        ) : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            name="startOn"
            type="date"
            label="Started"
            defaultValue={valueOf(state, "startOn", initial?.startOn)}
            error={errors.startOn}
          />
          <TextField
            name="expectedFinishOn"
            type="date"
            label="Expected finish"
            defaultValue={valueOf(state, "expectedFinishOn", initial?.expectedFinishOn)}
            error={errors.expectedFinishOn}
          />
          <TextField
            name="finishedOn"
            type="date"
            label="Finished"
            defaultValue={valueOf(state, "finishedOn", initial?.finishedOn)}
            error={errors.finishedOn}
          />
        </div>
      </Fieldset>

      <Fieldset legend="Money and people">
        <TextField
          name="budget"
          label="Budget in EC$ (optional)"
          inputMode="decimal"
          defaultValue={valueOf(state, "budget", initial?.budget)}
          error={errors.budget}
        />
        <SelectField
          name="bucket"
          label="Which books its money is kept in"
          defaultValue={valueOf(state, "bucket", initial?.bucket ?? "campaign")}
          options={BUCKETS.map((b) => ({ value: b, label: BUCKET_LABELS[b] }))}
          error={errors.bucket}
        />
        <SelectField
          name="leadId"
          label="Project lead"
          hint="They can tick milestones, add photos and post news for this project only."
          defaultValue={valueOf(state, "leadId", initial?.leadId)}
          placeholder="No lead"
          options={leads.map((l) => ({
            value: l.id,
            label: l.active ? l.displayName : `${l.displayName} (login switched off)`,
          }))}
          error={errors.leadId}
        />
      </Fieldset>

      <Checkbox
        name="isSample"
        label="This is SAMPLE content"
        hint="Marked SAMPLE on the website until it is real."
        defaultChecked={tickedOf(state, "isSample", initial?.isSample ?? false)}
      />

      <Button type="submit" loading={pending} className="self-start">
        {initial ? "Save project" : "Add project"}
      </Button>
    </form>
  );
}
