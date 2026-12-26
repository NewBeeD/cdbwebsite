"use client";

import Script from "next/script";
import { Banner } from "@/components/ui";
import { HONEYPOT_FIELD } from "@/lib/contact";
import { VILLAGE_LABELS } from "@/lib/places";
import { TURNSTILE_SCRIPT } from "@/lib/turnstile";

export const VILLAGE_OPTIONS = [
  { value: "colihaut", label: VILLAGE_LABELS.colihaut },
  { value: "dublanc", label: "Dublanc (including Syndicate)" },
  { value: "bioche", label: VILLAGE_LABELS.bioche },
];

/** The value to show in a box after a mistake: what was sent (first, for repeated names). */
export function sent(values: Record<string, string | string[]> | undefined, name: string) {
  const v = values?.[name];
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

/** The banners above a form: a problem saving it, or fields to fix. */
export function FormProblems({
  error,
  fieldErrors,
}: {
  error?: string;
  fieldErrors?: Record<string, string>;
}) {
  return (
    <>
      {error ? <Banner variant="error" title={error} /> : null}
      {fieldErrors && Object.keys(fieldErrors).length > 0 ? (
        <Banner variant="error" title="Please check the boxes marked below." />
      ) : null}
    </>
  );
}

/** The trap only bots fill in, and the Turnstile check when it is switched on. */
export function SpamGuards({
  idPrefix,
  turnstileSiteKey,
}: {
  idPrefix: string;
  turnstileSiteKey: string | null;
}) {
  return (
    <>
      {/* For bots only: people never see or fill this in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${idPrefix}-${HONEYPOT_FIELD}`}>Leave this empty</label>
        <input
          id={`${idPrefix}-${HONEYPOT_FIELD}`}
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
    </>
  );
}
