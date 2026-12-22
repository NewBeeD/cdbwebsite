"use client";

import { useActionState } from "react";
import { Banner, Button, Checkbox, CheckboxGroup, TextField } from "@/components/ui";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, ROLES, type Role } from "@/lib/auth/roles";
import {
  inviteStaff,
  resetTwoFactor,
  setActive,
  updateRoles,
  type StaffActionState,
} from "./actions";

function Result({ state }: { state: StaffActionState }) {
  if (state.error) return <Banner variant="error" title={state.error} />;
  if (state.message) return <Banner variant="success" title={state.message} />;
  return null;
}

function RoleChoices({ idPrefix, selected }: { idPrefix: string; selected?: readonly Role[] }) {
  return ROLES.map((role) => (
    <Checkbox
      key={role}
      id={`${idPrefix}-${role}`}
      name="roles"
      value={role}
      label={ROLE_LABELS[role]}
      hint={ROLE_DESCRIPTIONS[role]}
      defaultChecked={selected?.includes(role)}
    />
  ));
}

export function InviteForm() {
  const [state, action, pending] = useActionState<StaffActionState, FormData>(inviteStaff, {});
  const errors = state.fieldErrors ?? {};
  return (
    // Keyed on the message so the form clears after each invite.
    <form key={state.message} action={action} className="mt-4 flex flex-col gap-5">
      <Result state={state} />
      <TextField
        name="email"
        type="email"
        label="Email address"
        inputMode="email"
        autoComplete="off"
        required
        error={errors.email}
      />
      <TextField
        name="displayName"
        label="Name"
        hint="Shown beside their work in the admin, e.g. on entries they make."
        autoComplete="off"
        required
        error={errors.displayName}
      />
      <CheckboxGroup legend="Roles" error={errors.roles}>
        <RoleChoices idPrefix="invite" />
      </CheckboxGroup>
      <Button type="submit" loading={pending} className="self-start">
        Send invite
      </Button>
    </form>
  );
}

export function StaffControls({
  userId,
  name,
  roles,
  active,
  isMe,
  hasTwoFactor,
}: {
  userId: string;
  name: string;
  roles: readonly Role[];
  active: boolean;
  isMe: boolean;
  hasTwoFactor: boolean;
}) {
  const [rolesState, saveRoles, savingRoles] = useActionState<StaffActionState, FormData>(
    updateRoles,
    {},
  );
  const [activeState, toggleActive, toggling] = useActionState<StaffActionState, FormData>(
    setActive,
    {},
  );
  const [resetState, reset, resetting] = useActionState<StaffActionState, FormData>(
    resetTwoFactor,
    {},
  );

  return (
    <div className="mt-3 flex flex-col gap-3">
      <Result state={rolesState} />
      <Result state={activeState} />
      <Result state={resetState} />

      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-action">
          Change roles for {name}
        </summary>
        <form action={saveRoles} className="mt-2 flex flex-col gap-3">
          <input type="hidden" name="userId" value={userId} />
          <CheckboxGroup legend={<span className="sr-only">Roles for {name}</span>}>
            <RoleChoices idPrefix={`roles-${userId}`} selected={roles} />
          </CheckboxGroup>
          <Button type="submit" size="sm" loading={savingRoles} className="self-start">
            Save roles
          </Button>
        </form>
      </details>

      {isMe ? null : (
        <div className="flex flex-wrap gap-2">
          <form action={toggleActive}>
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="active" value={active ? "false" : "true"} />
            <Button type="submit" variant="secondary" size="sm" loading={toggling}>
              {active ? `Switch off ${name}'s login` : `Switch ${name}'s login back on`}
            </Button>
          </form>
          {hasTwoFactor ? (
            <form action={reset}>
              <input type="hidden" name="userId" value={userId} />
              <Button type="submit" variant="secondary" size="sm" loading={resetting}>
                Reset two-factor (lost phone)
              </Button>
            </form>
          ) : null}
        </div>
      )}
    </div>
  );
}
