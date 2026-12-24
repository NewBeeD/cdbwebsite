"use client";

import NextLink from "next/link";
import { useActionState, useState } from "react";
import { Button, TextAreaField, TextField, LINK_CLASSES } from "@/components/ui";
import { Choice, Fieldset, Result, valueOf, type FormState } from "../_components/form-bits";
import { saveSettings } from "./actions";

export function SettingsForm({
  initial,
}: {
  initial: { emergencyMode: boolean; emergencyMessage: string | null; whatsappUrl: string | null };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettings, {});
  return (
    <Fields
      key={state.attempt ?? 0}
      state={state}
      action={action}
      pending={pending}
      initial={initial}
    />
  );
}

function Fields({
  state,
  action,
  pending,
  initial,
}: {
  state: FormState;
  action: (form: FormData) => void;
  pending: boolean;
  initial: { emergencyMode: boolean; emergencyMessage: string | null; whatsappUrl: string | null };
}) {
  const errors = state.fieldErrors ?? {};
  const [mode, setMode] = useState(
    valueOf(state, "emergencyMode", initial.emergencyMode ? "on" : "off"),
  );
  return (
    <form action={action} className="flex flex-col gap-6">
      <Result state={state} />
      <Fieldset
        legend="Hurricane and emergency mode"
        hint={
          <>
            When it is on, a banner with your message shows at the top of every page, and the very
            light emergency page comes first in the menu. Its shelters, numbers, roads and supplies
            are edited in{" "}
            <NextLink href="/admin/emergency" className={LINK_CLASSES}>
              Emergency page
            </NextLink>
            .
          </>
        }
      >
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice
            name="emergencyMode"
            value="off"
            checked={mode === "off"}
            onChange={setMode}
            label="Off"
            hint="Normal days."
          />
          <Choice
            name="emergencyMode"
            value="on"
            checked={mode === "on"}
            onChange={setMode}
            label="On: show the emergency banner"
            hint="Storms, floods, road closures."
          />
        </div>
        <TextAreaField
          name="emergencyMessage"
          label="Banner message"
          hint="Short and clear, read on a phone with a weak signal. Up to 500 characters."
          rows={3}
          defaultValue={valueOf(state, "emergencyMessage", initial.emergencyMessage)}
          error={errors.emergencyMessage}
          required={mode === "on"}
        />
      </Fieldset>
      <Fieldset legend="WhatsApp updates link">
        <TextField
          name="whatsappUrl"
          label="WhatsApp channel or group invite link"
          hint="Used by every “Join WhatsApp updates” button. Leave empty to hide the button."
          type="url"
          inputMode="url"
          placeholder="https://whatsapp.com/channel/…"
          defaultValue={valueOf(state, "whatsappUrl", initial.whatsappUrl)}
          error={errors.whatsappUrl}
        />
      </Fieldset>
      <Button type="submit" loading={pending} className="self-start">
        Save settings
      </Button>
    </form>
  );
}
