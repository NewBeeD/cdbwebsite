"use client";

import { useActionState, useEffect, useState } from "react";
import { signUpVolunteer, type GetInvolvedState } from "@/app/(site)/get-involved/actions";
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
import {
  GET_INVOLVED_PATH,
  LIMITS,
  parseProjectSlug,
  SKILL_LABELS,
  VOLUNTEER_CONSENT_TEXT,
  VOLUNTEER_SKILLS,
} from "@/lib/get-involved";
import { FormProblems, sent, SpamGuards, VILLAGE_OPTIONS } from "./FormBits";

/**
 * Volunteer sign-up, with skills. Works before (or without) JavaScript: it posts to a
 * Server Action from the page's static shell. Links from a project page arrive as
 * ?project=<slug>, picked up once the page's script runs. The list is private.
 */
export function VolunteerForm({ turnstileSiteKey }: { turnstileSiteKey: string | null }) {
  const [state, action, pending] = useActionState<GetInvolvedState, FormData>(signUpVolunteer, {});
  const [project, setProject] = useState<string | null>(null);
  useEffect(() => {
    // Read once after the first paint; the page itself is the same for every visitor.
    const slug = parseProjectSlug(new URLSearchParams(window.location.search).get("project"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from the URL once
    setProject(slug);
  }, []);

  if (state.sent) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <Banner variant="success" title="Thank you for signing up.">
          Someone from the team will get in touch with you about the next day of work that fits what
          you can do.
        </Banner>
        <p>
          <Link href={GET_INVOLVED_PATH}>More ways to get involved</Link>
        </p>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  const v = state.values;
  const chosen = new Set(v ? [v.skills ?? []].flat() : []);
  const projectSlug = sent(v, "project") || project;

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-8" noValidate>
      <FormProblems error={state.error} fieldErrors={errors} />
      {projectSlug ? (
        <>
          <input type="hidden" name="project" value={projectSlug} />
          <p className="rounded-md bg-ground-2 px-4 py-3">
            You came from a project page. We will note that you would like to help with that
            project.
          </p>
        </>
      ) : null}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-3 text-xl font-bold">About you</legend>
        <TextField
          name="name"
          label="Your name"
          autoComplete="name"
          maxLength={LIMITS.name}
          defaultValue={sent(v, "name")}
          error={errors.name}
          required
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            name="phone"
            type="tel"
            label="Phone or WhatsApp number"
            autoComplete="tel"
            inputMode="tel"
            maxLength={LIMITS.phone}
            defaultValue={sent(v, "phone")}
            error={errors.phone}
          />
          <TextField
            name="email"
            type="email"
            label="Email (optional)"
            autoComplete="email"
            maxLength={LIMITS.email}
            defaultValue={sent(v, "email")}
            error={errors.email}
          />
        </div>
        <SelectField
          name="village"
          label="Where do you live? (optional)"
          options={VILLAGE_OPTIONS}
          placeholder="Choose, or leave it (abroad, or elsewhere)"
          defaultValue={sent(v, "village")}
          error={errors.village}
        />
      </fieldset>

      <CheckboxGroup legend="What can you help with?" error={errors.skills}>
        <p className="-mt-1 text-sm text-ink-muted">Tick as many as you like, or none.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {VOLUNTEER_SKILLS.map((s) => (
            <Checkbox
              key={s}
              id={`skill-${s}`}
              name="skills"
              value={s}
              label={SKILL_LABELS[s]}
              defaultChecked={chosen.has(s)}
            />
          ))}
        </div>
      </CheckboxGroup>

      <fieldset className="flex flex-col gap-5">
        <legend className="sr-only">More about how you can help</legend>
        <TextField
          name="otherSkills"
          label="Something else? (optional)"
          hint="Like “sewing”, “first aid” or “I have a truck”."
          maxLength={LIMITS.otherSkills}
          defaultValue={sent(v, "otherSkills")}
          error={errors.otherSkills}
        />
        <TextField
          name="availability"
          label="When are you usually free? (optional)"
          hint="Like “Saturday mornings” or “after 4 pm on weekdays”."
          maxLength={LIMITS.availability}
          defaultValue={sent(v, "availability")}
          error={errors.availability}
        />
        <TextAreaField
          name="note"
          label="Anything else we should know? (optional)"
          rows={3}
          maxLength={LIMITS.note}
          defaultValue={sent(v, "note")}
          error={errors.note}
        />
      </fieldset>

      <CheckboxGroup legend="Your permission" error={errors.consent}>
        <Checkbox
          id="volunteer-consent"
          name="consent"
          value="yes"
          label={VOLUNTEER_CONSENT_TEXT}
          defaultChecked={sent(v, "consent") === "yes"}
        />
      </CheckboxGroup>

      <SpamGuards idPrefix="volunteer" turnstileSiteKey={turnstileSiteKey} />

      <div className="flex flex-col gap-2">
        <Button type="submit" loading={pending} className="self-start">
          Sign me up
        </Button>
        <p className="text-sm text-ink-muted">
          Your details go on a private list. They are never shown on the website.
        </p>
      </div>
    </form>
  );
}
