"use client";

import { useActionState } from "react";
import { reportProblem, type GetInvolvedState } from "@/app/(site)/get-involved/actions";
import { Banner, Button, Link, SelectField, TextAreaField, TextField } from "@/components/ui";
import { LIMITS, REPORT_PHOTO_HINT } from "@/lib/get-involved";
import { ISSUE_KIND_LABELS, ISSUE_KINDS, ISSUES_PATH } from "@/lib/issues";
import { FormProblems, sent, SpamGuards, VILLAGE_OPTIONS } from "./FormBits";

const KIND_OPTIONS = ISSUE_KINDS.map((k) => ({ value: k, label: ISSUE_KIND_LABELS[k] }));

/**
 * Report a problem: what, which village, where, a description and an optional photo.
 * Works without JavaScript (the photo goes up with the form). The report waits, hidden,
 * until staff have read it; the reporter's name and contact are never shown.
 */
export function ReportForm({ turnstileSiteKey }: { turnstileSiteKey: string | null }) {
  const [state, action, pending] = useActionState<GetInvolvedState, FormData>(reportProblem, {});

  if (state.sent) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <Banner
          variant="success"
          title={
            state.number
              ? `Thank you. Your report is number ${state.number}.`
              : "Thank you. Your report is with us."
          }
        >
          We read every report, usually within a few days, then put it on the public Issues list and
          take it to the people who can fix it. Your name and number are never shown.
        </Banner>
        <p>
          <Link href={ISSUES_PATH}>See the Issues list</Link>
        </p>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  const v = state.values;
  return (
    <form action={action} className="flex max-w-2xl flex-col gap-8" noValidate>
      <FormProblems error={state.error} fieldErrors={errors} />

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-3 text-xl font-bold">The problem</legend>
        <SelectField
          name="kind"
          label="What kind of problem is it?"
          options={KIND_OPTIONS}
          placeholder="Choose one"
          defaultValue={sent(v, "kind")}
          error={errors.kind}
          required
        />
        <SelectField
          name="village"
          label="Village"
          options={VILLAGE_OPTIONS}
          placeholder="Choose the village"
          defaultValue={sent(v, "village")}
          error={errors.village}
          required
        />
        <TextField
          name="place"
          label="Where exactly?"
          hint="Like “the bend below the school” or “by the bus stop at the river”. Please don't give a person's home address."
          maxLength={LIMITS.place}
          defaultValue={sent(v, "place")}
          error={errors.place}
          required
        />
        <TextAreaField
          name="description"
          label="What is wrong?"
          hint="What you see, how long it has been like this, and who it affects. Shown on the Issues list once we have read it."
          rows={4}
          maxLength={LIMITS.description}
          defaultValue={sent(v, "description")}
          error={errors.description}
          required
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="report-photo" className="font-semibold">
            A photo (optional)
          </label>
          <p id="report-photo-hint" className="max-w-[60ch] text-sm text-ink-muted">
            {REPORT_PHOTO_HINT}
          </p>
          <input
            id="report-photo"
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            aria-describedby={
              errors.photo ? "report-photo-hint report-photo-error" : "report-photo-hint"
            }
            aria-invalid={errors.photo ? true : undefined}
            className="min-h-12 py-2"
          />
          {errors.photo ? (
            <p id="report-photo-error" className="text-sm font-semibold text-[var(--f-error-fg)]">
              {errors.photo}
            </p>
          ) : null}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-1 text-xl font-bold">About you (optional, never shown)</legend>
        <p className="-mt-2 max-w-[60ch] text-ink-muted">
          Only so we can ask you more, or tell you when it is fixed. We never put your name or
          number on the website.
        </p>
        <TextField
          name="reporterName"
          label="Your name"
          autoComplete="name"
          maxLength={LIMITS.name}
          defaultValue={sent(v, "reporterName")}
          error={errors.reporterName}
        />
        <TextField
          name="reporterContact"
          label="Your phone number or email"
          autoComplete="tel"
          maxLength={LIMITS.contact}
          defaultValue={sent(v, "reporterContact")}
          error={errors.reporterContact}
        />
      </fieldset>

      <SpamGuards idPrefix="report" turnstileSiteKey={turnstileSiteKey} />

      <div className="flex flex-col gap-2">
        <Button type="submit" loading={pending} className="self-start">
          Send the report
        </Button>
        <p className="text-sm text-ink-muted">It shows on the Issues list once we have read it.</p>
      </div>
    </form>
  );
}
