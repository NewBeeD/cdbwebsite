"use client";

import Script from "next/script";
import { useActionState, useEffect, useState } from "react";
import { sendMessage, type ContactState } from "@/app/(site)/contact/actions";
import { Banner, Button, SelectField, TextAreaField, TextField } from "@/components/ui";
import { CONTACT_LIMITS, HONEYPOT_FIELD, parseTransactionRef, REPLY_PROMISE } from "@/lib/contact";
import { VILLAGE_LABELS } from "@/lib/places";
import { TURNSTILE_SCRIPT } from "@/lib/turnstile";

const VILLAGE_OPTIONS = [
  { value: "colihaut", label: VILLAGE_LABELS.colihaut },
  { value: "dublanc", label: "Dublanc (including Syndicate)" },
  { value: "bioche", label: VILLAGE_LABELS.bioche },
];

/**
 * The contact form. Works before (or without) JavaScript: it posts to a Server Action, and
 * sits in the page's static shell (streamed content needs JavaScript to appear). A mistake
 * keeps everything typed and says what to fix under the field.
 *
 * "Question about a transaction?" links arrive as /contact?ref=12; the entry number is
 * filled in from the address once the page's script runs (without it, people type it).
 */
export function ContactForm({
  turnstileSiteKey,
}: {
  /** Set only when Turnstile is switched on. */
  turnstileSiteKey: string | null;
}) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendMessage, {});
  const [transactionRef, setTransactionRef] = useState<number | null>(null);
  useEffect(() => {
    // Read once after the first paint; the page itself is the same for every visitor.
    const ref = parseTransactionRef(new URLSearchParams(window.location.search).get("ref") ?? "");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from the URL once
    setTransactionRef(ref);
  }, []);

  if (state.sent) {
    return (
      <div role="status">
        <Banner variant="success" title="Thank you. Your message is on its way.">
          {REPLY_PROMISE} We reply by phone, WhatsApp or email, whichever you gave us.
        </Banner>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const ref = v.transactionNumber ?? (transactionRef ? String(transactionRef) : "");

  return (
    <form action={action} className="flex max-w-xl flex-col gap-5" noValidate>
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      {Object.keys(errors).length > 0 ? (
        <Banner variant="error" title="Please check the boxes marked below." />
      ) : null}

      {transactionRef ? (
        <p className="rounded-md border-2 border-hull bg-ground-2 px-4 py-3">
          You are asking about money entry <strong>#{transactionRef}</strong> on Every Dollar. Tell
          us what you would like to know.
        </p>
      ) : null}

      <TextField
        name="name"
        label="Your name"
        autoComplete="name"
        maxLength={CONTACT_LIMITS.name}
        defaultValue={v.name}
        error={errors.name}
        required
      />
      <TextField
        name="phone"
        type="tel"
        label="Phone or WhatsApp number"
        hint="So we can call or message you back."
        autoComplete="tel"
        inputMode="tel"
        maxLength={CONTACT_LIMITS.phone}
        defaultValue={v.phone}
        error={errors.phone}
      />
      <TextField
        name="email"
        type="email"
        label="Email (optional)"
        autoComplete="email"
        inputMode="email"
        maxLength={CONTACT_LIMITS.email}
        defaultValue={v.email}
        error={errors.email}
      />
      <SelectField
        name="village"
        label="Your village (optional)"
        options={VILLAGE_OPTIONS}
        placeholder="Choose one, or leave it"
        defaultValue={v.village ?? ""}
        error={errors.village}
      />
      <TextAreaField
        name="message"
        label="Your message"
        maxLength={CONTACT_LIMITS.message}
        defaultValue={v.message}
        error={errors.message}
        required
      />
      <TextField
        key={ref}
        name="transactionNumber"
        label="Money entry number (optional)"
        hint="Asking about an entry on Every Dollar? Its number, like 12."
        inputMode="numeric"
        autoComplete="off"
        className="max-w-60"
        defaultValue={ref}
        error={errors.transactionNumber}
      />

      {/* For bots only: people never see or fill this in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`field-${HONEYPOT_FIELD}`}>Leave this empty</label>
        <input
          id={`field-${HONEYPOT_FIELD}`}
          type="text"
          name={HONEYPOT_FIELD}
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      {turnstileSiteKey ? (
        <>
          <Script src={TURNSTILE_SCRIPT} strategy="afterInteractive" />
          <div className="cf-turnstile" data-sitekey={turnstileSiteKey} />
        </>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button type="submit" loading={pending} className="self-start">
          Send message
        </Button>
        <p className="text-sm text-ink-muted">{REPLY_PROMISE}</p>
      </div>
    </form>
  );
}
