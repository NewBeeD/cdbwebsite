"use client";

import { useActionState, useState } from "react";
import { Button, SelectField, TextAreaField, TextField } from "@/components/ui";
import {
  EMERGENCY_KINDS,
  EMERGENCY_STATUSES,
  ITEM_LIMITS,
  KIND_SECTIONS,
  STATUS_LABELS,
  STATUS_UNKNOWN,
  villageHeading,
  type EmergencyKind,
  type EmergencyStatus,
} from "@/lib/emergency";
import type { Village } from "@/lib/places";
import { VILLAGES } from "@/lib/projects";
import { Result, valueOf, type FormAction, type FormState } from "../_components/form-bits";
import { createEmergencyItem, saveEmergencyItem, setEmergencyStatus } from "./actions";

export type ItemInitial = {
  id?: string;
  kind: EmergencyKind;
  village: Village | null;
  position: number;
  name: string;
  details: string | null;
  phone: string | null;
  status: EmergencyStatus | null;
};

const NAME_HINTS: Record<EmergencyKind, string> = {
  phone_number: "Who answers, like “Police, fire and ambulance”.",
  shelter: "The building, like “Colihaut Primary School”.",
  road: "The stretch, like “Main road, Colihaut to Dublanc”.",
  supply: "Where, like “Bioche community centre: water”.",
};

const statusOptions = (kind: Exclude<EmergencyKind, "phone_number">) => [
  { value: "unknown", label: STATUS_UNKNOWN },
  ...EMERGENCY_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[kind][s] })),
];

/** Add or change one line of the emergency page. */
export function ItemForm({ initial }: { initial: ItemInitial }) {
  const action: FormAction = initial.id ? saveEmergencyItem : createEmergencyItem;
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <ItemFields
      key={state.attempt ?? 0}
      state={state}
      run={run}
      pending={pending}
      initial={initial}
    />
  );
}

function ItemFields({
  state,
  run,
  pending,
  initial,
}: {
  state: FormState;
  run: (form: FormData) => void;
  pending: boolean;
  initial: ItemInitial;
}) {
  const errors = state.fieldErrors ?? {};
  const [kind, setKind] = useState(valueOf(state, "kind", initial.kind) as EmergencyKind);
  return (
    <form action={run} className="flex flex-col gap-5">
      <Result state={state} />
      {initial.id ? <input type="hidden" name="itemId" value={initial.id} /> : null}
      <SelectField
        name="kind"
        label="What is it?"
        value={kind}
        onChange={(e) => setKind(e.target.value as EmergencyKind)}
        options={EMERGENCY_KINDS.map((k) => ({ value: k, label: KIND_SECTIONS[k].one }))}
        error={errors.kind}
      />
      <SelectField
        name="village"
        label="Village"
        defaultValue={valueOf(state, "village", initial.village ?? "all")}
        options={[
          { value: "all", label: villageHeading(null) },
          ...VILLAGES.map((v) => ({ value: v, label: villageHeading(v) })),
        ]}
        error={errors.village}
      />
      <TextField
        name="name"
        label="Name"
        hint={NAME_HINTS[kind]}
        maxLength={ITEM_LIMITS.name}
        defaultValue={valueOf(state, "name", initial.name)}
        error={errors.name}
        required
      />
      {kind !== "phone_number" ? (
        <SelectField
          name="status"
          label="Status now"
          defaultValue={valueOf(state, "status", initial.status ?? "unknown")}
          options={statusOptions(kind)}
          error={errors.status}
        />
      ) : null}
      <TextField
        name="phone"
        label={kind === "phone_number" ? "Number to call" : "Phone number (optional)"}
        type="tel"
        inputMode="tel"
        maxLength={ITEM_LIMITS.phone}
        defaultValue={valueOf(state, "phone", initial.phone)}
        error={errors.phone}
        required={kind === "phone_number"}
      />
      <TextAreaField
        name="details"
        label="Details (optional)"
        hint="Short and plain: opening hours, what to bring, which way round. Up to 500 characters."
        rows={3}
        maxLength={ITEM_LIMITS.details}
        defaultValue={valueOf(state, "details", initial.details)}
        error={errors.details}
      />
      <TextField
        name="position"
        label="Order in its list"
        hint="0 comes first. Items with the same number go in name order."
        type="number"
        inputMode="numeric"
        min={0}
        max={10000}
        defaultValue={valueOf(state, "position", String(initial.position))}
        error={errors.position}
        className="max-w-40"
      />
      <Button type="submit" loading={pending} className="self-start">
        {initial.id ? "Save" : "Add to the emergency page"}
      </Button>
    </form>
  );
}

/** Change one item's status in one step, from the list. */
export function StatusForm({
  id,
  name,
  kind,
  status,
}: {
  id: string;
  name: string;
  kind: Exclude<EmergencyKind, "phone_number">;
  status: EmergencyStatus | null;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(setEmergencyStatus, {});
  return (
    <form action={run} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="itemId" value={id} />
      <SelectField
        id={`status-${id}`}
        name="status"
        label={<span className="sr-only">Status of {name}</span>}
        defaultValue={status ?? "unknown"}
        options={statusOptions(kind)}
      />
      <Button type="submit" variant="secondary" size="sm" loading={pending}>
        Save status<span className="sr-only"> of {name}</span>
      </Button>
      <div className="basis-full">
        <Result state={state} />
      </div>
    </form>
  );
}
