"use client";

import Script from "next/script";
import { useActionState } from "react";
import { submitEvent, type SubmitState } from "@/app/(site)/events/submit/actions";
import {
  Banner,
  Button,
  Checkbox,
  CheckboxGroup,
  Link,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui";
import { HONEYPOT_FIELD } from "@/lib/contact";
import {
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  EVENTS_PATH,
  SUBMIT_LIMITS,
  SUBMIT_PERMISSION_TEXT,
} from "@/lib/events";
import { VILLAGE_LABELS } from "@/lib/places";
import { TURNSTILE_SCRIPT } from "@/lib/turnstile";

const VILLAGE_OPTIONS = [
  { value: "colihaut", label: VILLAGE_LABELS.colihaut },
  { value: "dublanc", label: "Dublanc (including Syndicate)" },
  { value: "bioche", label: VILLAGE_LABELS.bioche },
];

const TYPE_OPTIONS = EVENT_TYPES.map((t) => ({ value: t, label: EVENT_TYPE_LABELS[t] }));

/**
 * "Submit your event". Works before (or without) JavaScript: it posts to a Server Action,
 * and sits in the page's static shell. A mistake keeps everything typed and says what to
 * fix under the field. The event waits, hidden, until staff have checked it.
 */
export function SubmitEventForm({ turnstileSiteKey }: { turnstileSiteKey: string | null }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitEvent, {});

  if (state.sent) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <Banner variant="success" title="Thank you. Your event is with us.">
          We check every event before it goes on the calendar, usually within a few days. If
          something is unclear we will call or write to you first.
        </Banner>
        <p>
          <Link href={EVENTS_PATH}>Back to the events</Link>
        </p>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  const v = state.values ?? {};
  // A fresh form starts "free"; after a mistake, the box stays as it was sent.
  const free = state.values ? v.isFree === "on" : true;

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-8" noValidate>
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      {Object.keys(errors).length > 0 ? (
        <Banner variant="error" title="Please check the boxes marked below." />
      ) : null}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-3 text-xl font-bold">The event</legend>
        <TextField
          name="title"
          label="Name of the event"
          hint="Like “Youth football tournament” or “Harvest festival”."
          maxLength={160}
          defaultValue={v.title}
          error={errors.title}
          required
        />
        <SelectField
          name="type"
          label="What kind of event is it?"
          options={TYPE_OPTIONS}
          placeholder="Choose one"
          defaultValue={v.type ?? ""}
          error={errors.type}
          required
        />
        <TextAreaField
          name="description"
          label="About it (optional)"
          hint="What happens, what to bring. Shown on the website."
          rows={3}
          maxLength={2000}
          defaultValue={v.description}
          error={errors.description}
        />
        <TextField
          name="audience"
          label="Who is it for? (optional)"
          hint="Like “Everyone”, “Youths 12 to 18” or “Elders”."
          maxLength={160}
          defaultValue={v.audience}
          error={errors.audience}
        />
        <Checkbox name="isFree" label="It is free to attend" defaultChecked={free} />
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-3 text-xl font-bold">When</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="startDay"
            type="date"
            label="Day"
            defaultValue={v.startDay}
            error={errors.startDay}
            required
          />
          <TextField
            name="startTime"
            type="time"
            label="Starts at"
            hint="Like 16:00 for 4 pm."
            defaultValue={v.startTime}
            error={errors.startTime}
            required
          />
          <TextField
            name="endTime"
            type="time"
            label="Ends at (optional)"
            defaultValue={v.endTime}
            error={errors.endTime}
          />
          <TextField
            name="endDay"
            type="date"
            label="Ends on another day? (optional)"
            defaultValue={v.endDay}
            error={errors.endDay}
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-3 text-xl font-bold">Where, and who runs it</legend>
        <TextField
          name="place"
          label="Place"
          hint="Like “Bioche basketball court” or “Colihaut church hall”."
          maxLength={160}
          defaultValue={v.place}
          error={errors.place}
          required
        />
        <SelectField
          name="village"
          label="Village"
          options={VILLAGE_OPTIONS}
          placeholder="All three villages, or somewhere else"
          defaultValue={v.village ?? ""}
          error={errors.village}
        />
        <TextField
          name="organiser"
          label="Group running it"
          hint="Your village council, club, church or group. Shown on the website."
          maxLength={160}
          defaultValue={v.organiser}
          error={errors.organiser}
          required
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="contactName"
            label="Contact person for the public (optional)"
            hint="Shown on the website. Only with their agreement."
            maxLength={120}
            defaultValue={v.contactName}
            error={errors.contactName}
          />
          <TextField
            name="contactPhone"
            type="tel"
            label="Their phone number (optional)"
            hint="Shown on the website. Only with their agreement."
            inputMode="tel"
            maxLength={40}
            defaultValue={v.contactPhone}
            error={errors.contactPhone}
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-1 text-xl font-bold">About you (kept private)</legend>
        <p className="max-w-[60ch] text-ink-muted">
          So we can check the details with you. We never put these on the website.
        </p>
        <TextField
          name="senderName"
          label="Your name"
          autoComplete="name"
          maxLength={SUBMIT_LIMITS.name}
          defaultValue={v.senderName}
          error={errors.senderName}
          required
        />
        <TextField
          name="senderContact"
          label="Your phone number or email"
          autoComplete="tel"
          maxLength={SUBMIT_LIMITS.contact}
          defaultValue={v.senderContact}
          error={errors.senderContact}
          required
        />
        <TextAreaField
          name="senderNote"
          label="Anything else we should know? (optional)"
          rows={2}
          maxLength={SUBMIT_LIMITS.note}
          defaultValue={v.senderNote}
          error={errors.senderNote}
        />
      </fieldset>

      <CheckboxGroup legend="Permission" error={errors.permission}>
        <Checkbox
          name="permission"
          value="yes"
          label={SUBMIT_PERMISSION_TEXT}
          defaultChecked={v.permission === "yes"}
        />
      </CheckboxGroup>

      {/* For bots only: people never see or fill this in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`event-${HONEYPOT_FIELD}`}>Leave this empty</label>
        <input
          id={`event-${HONEYPOT_FIELD}`}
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
          Send the event
        </Button>
        <p className="text-sm text-ink-muted">It shows on the calendar once we have checked it.</p>
      </div>
    </form>
  );
}
