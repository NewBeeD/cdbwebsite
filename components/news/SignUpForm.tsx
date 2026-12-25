"use client";

import Script from "next/script";
import { useActionState } from "react";
import { signUp, type SignupState } from "@/app/(site)/news/actions";
import { Banner, Button, Checkbox, FieldError, SelectField, TextField } from "@/components/ui";
import { HONEYPOT_FIELD } from "@/lib/contact";
import { SIGNUP_CONSENT_TEXT, SIGNUP_LIMITS, type SignupChannel } from "@/lib/news";
import { VILLAGE_LABELS } from "@/lib/places";
import { TURNSTILE_SCRIPT } from "@/lib/turnstile";

const VILLAGE_OPTIONS = [
  { value: "colihaut", label: VILLAGE_LABELS.colihaut },
  { value: "dublanc", label: "Dublanc (including Syndicate)" },
  { value: "bioche", label: VILLAGE_LABELS.bioche },
];

/**
 * "Get the news": email or WhatsApp, with the consent tick (its exact words are stored with
 * the sign-up). Works without JavaScript: it posts to a Server Action and sits in the page's
 * static shell. The field for the channel not chosen is hidden with CSS (:has), so that
 * works without JavaScript too.
 */
export function SignUpForm({
  turnstileSiteKey,
  idPrefix = "signup",
}: {
  turnstileSiteKey: string | null;
  idPrefix?: string;
}) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signUp, {});

  if (state.done) {
    return (
      <div role="status">
        <Banner
          variant="success"
          title={
            state.done === "email"
              ? "Thank you. Now check your email."
              : "Thank you. You're on the list for WhatsApp news."
          }
        >
          {state.done === "email"
            ? "We sent you a link to confirm. The news starts once you press it. If nothing comes in a few minutes, look in your spam folder."
            : "We add numbers to the WhatsApp list by hand, so the first message may take a few days. Reply STOP to any message to stop."}
        </Banner>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const channel: SignupChannel = v.channel === "whatsapp" ? "whatsapp" : "email";
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <form
      action={action}
      noValidate
      // Show only the boxes for the way chosen (no JavaScript needed).
      className="flex max-w-xl flex-col gap-5 [&:has([data-channel=email]:checked)_.only-whatsapp]:hidden [&:has([data-channel=whatsapp]:checked)_.only-email]:hidden"
    >
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      {Object.keys(errors).length > 0 ? (
        <Banner variant="error" title="Please check the boxes marked below." />
      ) : null}

      <fieldset aria-invalid={errors.channel ? true : undefined} className="flex flex-col gap-1">
        <legend className="mb-1 font-semibold">How should we send the news?</legend>
        <div className="flex flex-wrap gap-x-6">
          {(["email", "whatsapp"] as const).map((c) => (
            <label
              key={c}
              htmlFor={id(`channel-${c}`)}
              className="flex min-h-11 cursor-pointer items-center gap-3"
            >
              <input
                id={id(`channel-${c}`)}
                type="radio"
                name="channel"
                value={c}
                data-channel={c}
                defaultChecked={channel === c}
                className="size-6 shrink-0 accent-[var(--c-action)]"
              />
              <span className="font-semibold">{c === "email" ? "By email" : "On WhatsApp"}</span>
            </label>
          ))}
        </div>
        {errors.channel ? <FieldError>{errors.channel}</FieldError> : null}
      </fieldset>

      <div className="only-email">
        <TextField
          id={id("email")}
          name="email"
          type="email"
          label="Your email address"
          autoComplete="email"
          inputMode="email"
          maxLength={SIGNUP_LIMITS.email}
          defaultValue={v.email}
          error={errors.email}
        />
      </div>
      <div className="only-whatsapp">
        <TextField
          id={id("phone")}
          name="phone"
          type="tel"
          label="Your WhatsApp number"
          hint="Like 767 555 0100. From abroad, start with + and the country code."
          autoComplete="tel"
          inputMode="tel"
          maxLength={SIGNUP_LIMITS.phone}
          defaultValue={v.phone}
          error={errors.phone}
        />
      </div>

      <TextField
        id={id("name")}
        name="name"
        label="Your name (optional)"
        autoComplete="name"
        maxLength={SIGNUP_LIMITS.name}
        defaultValue={v.name}
        error={errors.name}
      />
      <SelectField
        id={id("village")}
        name="village"
        label="Your village (optional)"
        hint="So we can send news from your village first."
        options={VILLAGE_OPTIONS}
        placeholder="Choose one, or leave it"
        defaultValue={v.village ?? ""}
        error={errors.village}
      />

      <div className="flex flex-col gap-1">
        <div className="only-email">
          <Checkbox
            id={id("consent-email")}
            name="consent"
            value="yes"
            label={SIGNUP_CONSENT_TEXT.email}
            aria-invalid={errors.consent ? true : undefined}
          />
        </div>
        <div className="only-whatsapp">
          <Checkbox
            id={id("consent-whatsapp")}
            name="consent"
            value="yes"
            label={SIGNUP_CONSENT_TEXT.whatsapp}
            aria-invalid={errors.consent ? true : undefined}
          />
        </div>
        {errors.consent ? <FieldError>{errors.consent}</FieldError> : null}
      </div>

      {/* For bots only: people never see or fill this in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={id(HONEYPOT_FIELD)}>Leave this empty</label>
        <input
          id={id(HONEYPOT_FIELD)}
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

      <Button type="submit" loading={pending} className="self-start">
        Sign up
      </Button>
    </form>
  );
}
