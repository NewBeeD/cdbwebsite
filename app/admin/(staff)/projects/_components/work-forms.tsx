"use client";

import { useActionState } from "react";
import { Button, Checkbox, SelectField, TextAreaField, TextField } from "@/components/ui";
import { ADVOCACY_LABELS, ADVOCACY_TYPES } from "@/lib/content-admin";
import {
  ActionButton,
  DeleteForm,
  FileInput,
  PhotoFields,
  Result,
  valueOf,
  type ConsentOption,
  type FormState,
} from "../../_components/form-bits";
import {
  addAdvocacy,
  addMilestone,
  addProjectPhoto,
  completeMilestone,
  deleteAdvocacy,
  deleteMilestone,
  moveMilestone,
  reopenMilestone,
  replyAdvocacy,
  updateMilestone,
} from "../actions";

// Milestones, advocacy actions and project photos: the work on one project.

export function AddMilestoneForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addMilestone, {});
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} key={state.attempt ?? 0} className="flex flex-col gap-3">
      <Result state={state} />
      <input type="hidden" name="projectId" value={projectId} />
      <TextField
        id="new-milestone-title"
        name="title"
        label="New milestone"
        hint="One step people can see, like “Pour the floor”."
        defaultValue={state.message ? "" : valueOf(state, "title")}
        error={errors.title}
      />
      <TextField
        id="new-milestone-weight"
        name="weight"
        label="Weight (optional)"
        hint="Leave empty for equal shares. Used only when every milestone has one."
        inputMode="numeric"
        defaultValue={state.message ? "" : valueOf(state, "weight")}
        error={errors.weight}
        className="max-w-48"
      />
      <Button type="submit" variant="secondary" loading={pending} className="self-start">
        Add milestone
      </Button>
    </form>
  );
}

export type AdminMilestone = {
  id: string;
  title: string;
  weight: number | null;
  done: boolean;
  doneOn: string | null;
  note: string | null;
  proofPhotoId: string | null;
};

function EditMilestone({ m }: { m: AdminMilestone }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateMilestone, {});
  const errors = state.fieldErrors ?? {};
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-action">
        Change wording or weight
      </summary>
      <form action={action} key={state.attempt ?? 0} className="mt-2 flex flex-col gap-3">
        <Result state={state} />
        <input type="hidden" name="milestoneId" value={m.id} />
        <TextField
          id={`title-${m.id}`}
          name="title"
          label="Milestone"
          defaultValue={valueOf(state, "title", m.title)}
          error={errors.title}
        />
        <TextField
          id={`weight-${m.id}`}
          name="weight"
          label="Weight (optional)"
          inputMode="numeric"
          defaultValue={valueOf(state, "weight", m.weight === null ? "" : String(m.weight))}
          error={errors.weight}
          className="max-w-48"
        />
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          loading={pending}
          className="self-start"
        >
          Save milestone
        </Button>
      </form>
    </details>
  );
}

function CompleteMilestone({
  m,
  consents,
  today,
}: {
  m: AdminMilestone;
  consents: readonly ConsentOption[];
  today: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(completeMilestone, {});
  const errors = state.fieldErrors ?? {};
  return (
    <details open={Boolean(state.fieldErrors || state.error)}>
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-action">
        Tick done…
      </summary>
      <form action={action} key={state.attempt ?? 0} className="mt-2 flex flex-col gap-4">
        <Result state={state} />
        <input type="hidden" name="milestoneId" value={m.id} />
        <TextField
          id={`doneOn-${m.id}`}
          name="doneOn"
          type="date"
          label="Day it was finished"
          max={today}
          defaultValue={valueOf(state, "doneOn", today)}
          error={errors.doneOn}
          required
        />
        <TextAreaField
          id={`note-${m.id}`}
          name="note"
          label="Note (optional)"
          rows={2}
          defaultValue={valueOf(state, "note")}
          error={errors.note}
        />
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold">
            Add a proof photo (recommended)
          </summary>
          <div className="mt-2">
            <PhotoFields
              state={state}
              consents={consents}
              today={today}
              idPrefix={`proof-${m.id}`}
              withStage
              requiredFile={false}
              fileLabel="Proof photo"
            />
          </div>
        </details>
        <Button type="submit" size="sm" loading={pending} className="self-start">
          Mark “{m.title}” done
        </Button>
      </form>
    </details>
  );
}

export function MilestoneControls({
  m,
  first,
  last,
  consents,
  today,
}: {
  m: AdminMilestone;
  first: boolean;
  last: boolean;
  consents: readonly ConsentOption[];
  today: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {m.done ? (
        <ActionButton action={reopenMilestone} hidden={{ milestoneId: m.id }}>
          Mark not done (a mistake)
        </ActionButton>
      ) : (
        <CompleteMilestone m={m} consents={consents} today={today} />
      )}
      <EditMilestone m={m} />
      <div className="flex flex-wrap gap-2">
        {first ? null : (
          <ActionButton
            action={moveMilestone}
            hidden={{ milestoneId: m.id, direction: "up" }}
            variant="quiet"
          >
            Move up
          </ActionButton>
        )}
        {last ? null : (
          <ActionButton
            action={moveMilestone}
            hidden={{ milestoneId: m.id, direction: "down" }}
            variant="quiet"
          >
            Move down
          </ActionButton>
        )}
      </div>
      <DeleteForm
        action={deleteMilestone}
        hidden={{ milestoneId: m.id }}
        what="this milestone"
        warning="The progress bar is worked out again without it. This can't be undone."
      />
    </div>
  );
}

export function AddProjectPhotoForm({
  projectId,
  consents,
  today,
}: {
  projectId: string;
  consents: readonly ConsentOption[];
  today: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addProjectPhoto, {});
  return (
    <form action={action} key={state.attempt ?? 0} className="flex flex-col gap-4">
      <Result state={state} />
      <input type="hidden" name="projectId" value={projectId} />
      <PhotoFields
        state={state}
        consents={consents}
        today={today}
        idPrefix="project-photo"
        withStage
      />
      <Button type="submit" variant="secondary" loading={pending} className="self-start">
        Save photo
      </Button>
    </form>
  );
}

export function AddAdvocacyForm({ projectId, today }: { projectId: string; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addAdvocacy, {});
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} key={state.attempt ?? 0} className="flex flex-col gap-4">
      <Result state={state} />
      <input type="hidden" name="projectId" value={projectId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="adv-takenOn"
          name="takenOn"
          type="date"
          label="Day it was done"
          max={today}
          defaultValue={state.message ? today : valueOf(state, "takenOn", today)}
          error={errors.takenOn}
          required
        />
        <SelectField
          id="adv-type"
          name="type"
          label="What was done"
          defaultValue={state.message ? "" : valueOf(state, "type")}
          placeholder="Choose one"
          options={ADVOCACY_TYPES.map((t) => ({ value: t, label: ADVOCACY_LABELS[t] }))}
          error={errors.type}
        />
      </div>
      <TextField
        id="adv-sentTo"
        name="sentTo"
        label="Sent to, or met with"
        hint="An office or a role, like “Ministry of Public Works”. No attacks on anyone."
        defaultValue={state.message ? "" : valueOf(state, "sentTo")}
        error={errors.sentTo}
        required
      />
      <TextAreaField
        id="adv-summary"
        name="summary"
        label="What was asked"
        rows={2}
        defaultValue={state.message ? "" : valueOf(state, "summary")}
        error={errors.summary}
        required
      />
      <TextAreaField
        id="adv-response"
        name="response"
        label="Reply so far (optional)"
        rows={2}
        defaultValue={state.message ? "" : valueOf(state, "response")}
        error={errors.response}
      />
      <TextField
        id="adv-responseOn"
        name="responseOn"
        type="date"
        label="Day of the reply (optional)"
        max={today}
        defaultValue={state.message ? "" : valueOf(state, "responseOn")}
        error={errors.responseOn}
      />
      <FileInput
        id="adv-file"
        name="file"
        label="The letter as a PDF (optional)"
        hint="Its hidden details (author, software) are removed when it is saved."
        accept="application/pdf"
        error={errors.file}
      />
      <Checkbox
        id="adv-publishLetter"
        name="publishLetter"
        label="Show the letter on the project page"
        hint="Check it has no private phone numbers, addresses or ID numbers first."
      />
      <Button type="submit" variant="secondary" loading={pending} className="self-start">
        Record action
      </Button>
    </form>
  );
}

export function AdvocacyControls({
  actionId,
  hasReply,
  today,
}: {
  actionId: string;
  hasReply: boolean;
  today: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(replyAdvocacy, {});
  const errors = state.fieldErrors ?? {};
  return (
    <div className="flex flex-col gap-2">
      {hasReply ? null : (
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-action">
            Record the reply…
          </summary>
          <form action={action} key={state.attempt ?? 0} className="mt-2 flex flex-col gap-3">
            <Result state={state} />
            <input type="hidden" name="actionId" value={actionId} />
            <TextAreaField
              id={`reply-${actionId}`}
              name="response"
              label="The reply"
              rows={2}
              defaultValue={valueOf(state, "response")}
              error={errors.response}
            />
            <TextField
              id={`replyOn-${actionId}`}
              name="responseOn"
              type="date"
              label="Day it came"
              max={today}
              defaultValue={valueOf(state, "responseOn", today)}
              error={errors.responseOn}
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              loading={pending}
              className="self-start"
            >
              Save reply
            </Button>
          </form>
        </details>
      )}
      <DeleteForm action={deleteAdvocacy} hidden={{ actionId }} what="this action" />
    </div>
  );
}
