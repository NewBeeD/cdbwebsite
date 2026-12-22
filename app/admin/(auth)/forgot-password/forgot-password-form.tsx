"use client";

import { useActionState } from "react";
import { Banner, Button, TextField } from "@/components/ui";
import { requestPasswordReset, type FormState } from "../actions";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {});
  if (state.done) {
    return (
      <Banner variant="success" title="Check your email." className="mt-6">
        If that address belongs to a staff login, a link is on its way. It works once and expires
        after an hour. Nothing arrived? Check your spam folder, then ask the admin.
      </Banner>
    );
  }
  return (
    <form action={action} className="mt-6 flex flex-col gap-5">
      <TextField
        name="email"
        type="email"
        label="Email address"
        autoComplete="username"
        inputMode="email"
        required
        error={state.error}
      />
      <Button type="submit" loading={pending} className="self-start">
        Email me a link
      </Button>
    </form>
  );
}
