"use client";

import { useActionState } from "react";
import { Banner, Button, TextField } from "@/components/ui";
import { signIn, type FormState } from "../actions";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="mt-6 flex flex-col gap-5">
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      <input type="hidden" name="next" value={next} />
      <TextField
        name="email"
        type="email"
        label="Email address"
        autoComplete="username"
        inputMode="email"
        required
        defaultValue={state.email}
      />
      <TextField
        name="password"
        type="password"
        label="Password"
        autoComplete="current-password"
        required
      />
      <Button type="submit" loading={pending} className="self-start">
        Sign in
      </Button>
    </form>
  );
}
