"use client";

import { useActionState } from "react";
import { Banner, Button, TextField } from "@/components/ui";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/forms";
import { setPassword, type FormState } from "../actions";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setPassword, {});
  return (
    <form action={action} className="mt-6 flex flex-col gap-5">
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      <TextField
        name="password"
        type="password"
        label="New password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={72}
        required
      />
      <TextField
        name="confirm"
        type="password"
        label="Type it again"
        autoComplete="new-password"
        required
      />
      <Button type="submit" loading={pending} className="self-start">
        Save password
      </Button>
    </form>
  );
}
