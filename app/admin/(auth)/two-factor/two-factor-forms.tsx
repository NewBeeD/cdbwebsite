"use client";

import { useActionState } from "react";
import { Banner, Button, TextField } from "@/components/ui";
import { startTwoFactorSetup, verifyTwoFactor, type SetupState } from "../actions";

function CodeForm({ factorId, next, label }: { factorId: string; next: string; label: string }) {
  const [state, action, pending] = useActionState<SetupState, FormData>(verifyTwoFactor, {});
  return (
    <form action={action} className="mt-6 flex flex-col gap-5">
      <input type="hidden" name="factorId" value={factorId} />
      <input type="hidden" name="next" value={next} />
      <TextField
        name="code"
        label="6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]*"
        maxLength={7}
        required
        autoFocus
        error={state.error}
        className="max-w-48"
      />
      <Button type="submit" loading={pending} className="self-start">
        {label}
      </Button>
    </form>
  );
}

/** Sign-in step for someone who already has an authenticator app set up. */
export function TwoFactorCheck({ factorId, next }: { factorId: string; next: string }) {
  return <CodeForm factorId={factorId} next={next} label="Continue" />;
}

/** First-time set-up: show a QR code, then check one code from the app. */
export function TwoFactorSetup({ next }: { next: string }) {
  const [setup, start, starting] = useActionState<SetupState>(startTwoFactorSetup, {});

  if (!setup.factorId) {
    return (
      <form action={start} className="mt-6 flex flex-col gap-4">
        {setup.error ? <Banner variant="error" title={setup.error} /> : null}
        <ol className="list-decimal space-y-2 pl-6">
          <li>
            Install a free authenticator app on your phone, such as Google Authenticator or
            Microsoft Authenticator.
          </li>
          <li>Press the button below to get your QR code.</li>
        </ol>
        <Button type="submit" loading={starting} className="self-start">
          Show my QR code
        </Button>
      </form>
    );
  }

  return (
    <div className="mt-6">
      <ol className="list-decimal space-y-2 pl-6" start={3}>
        <li>In the app, add an account and scan this code.</li>
      </ol>
      {/* Supabase returns the QR code as an SVG data URL, made on the server. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={setup.qrCode}
        alt="QR code to scan with your authenticator app"
        width={200}
        height={200}
        className="mt-4 rounded-md border-2 border-rule-soft bg-white p-2"
      />
      <details className="mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold">
          Can&rsquo;t scan it? Type this key instead
        </summary>
        <p className="mt-1 font-mono text-base break-all">{setup.secret}</p>
      </details>
      <ol className="mt-4 list-decimal space-y-2 pl-6" start={4}>
        <li>Type the 6-digit code the app now shows.</li>
      </ol>
      <CodeForm factorId={setup.factorId} next={next} label="Finish set-up" />
    </div>
  );
}
