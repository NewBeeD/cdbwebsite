"use client";

import { useActionState } from "react";
import { sendIdea, type GetInvolvedState } from "@/app/(site)/get-involved/actions";
import { Banner, Button, Link, SelectField, TextAreaField, TextField } from "@/components/ui";
import { GET_INVOLVED_PATH, LIMITS } from "@/lib/get-involved";
import { FormProblems, sent, SpamGuards, VILLAGE_OPTIONS } from "./FormBits";

/**
 * The ideas box: "What should we fix next?". Works without JavaScript. The idea goes to
 * the team privately; a name and contact are optional.
 */
export function IdeaForm({ turnstileSiteKey }: { turnstileSiteKey: string | null }) {
  const [state, action, pending] = useActionState<GetInvolvedState, FormData>(sendIdea, {});

  if (state.sent) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <Banner variant="success" title="Thank you. Your idea is with the team.">
          We read every idea. The ones we take up become projects, and you will see them on the
          Projects page.
        </Banner>
        <p>
          <Link href={GET_INVOLVED_PATH}>More ways to get involved</Link>
        </p>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  const v = state.values;
  return (
    <form action={action} className="flex max-w-2xl flex-col gap-6" noValidate>
      <FormProblems error={state.error} fieldErrors={errors} />
      <TextAreaField
        name="idea"
        label="What should we fix next?"
        hint="A road, a playing field, a skills class, anything. Say why it matters."
        rows={5}
        maxLength={LIMITS.idea}
        defaultValue={sent(v, "idea")}
        error={errors.idea}
        required
      />
      <SelectField
        name="village"
        label="Which village is it for? (optional)"
        options={VILLAGE_OPTIONS}
        placeholder="All three, or not sure"
        defaultValue={sent(v, "village")}
        error={errors.village}
      />
      <fieldset className="flex flex-col gap-5">
        <legend className="mb-1 text-lg font-bold">About you (optional, kept private)</legend>
        <p className="-mt-2 max-w-[60ch] text-sm text-ink-muted">
          Only if you would like us to talk it over with you. Leave these empty to send it without
          your name.
        </p>
        <TextField
          name="name"
          label="Your name"
          autoComplete="name"
          maxLength={LIMITS.name}
          defaultValue={sent(v, "name")}
          error={errors.name}
        />
        <TextField
          name="contact"
          label="Your phone number or email"
          autoComplete="tel"
          maxLength={LIMITS.contact}
          defaultValue={sent(v, "contact")}
          error={errors.contact}
        />
      </fieldset>

      <SpamGuards idPrefix="idea" turnstileSiteKey={turnstileSiteKey} />

      <Button type="submit" loading={pending} className="self-start">
        Send the idea
      </Button>
    </form>
  );
}
