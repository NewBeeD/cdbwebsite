"use client";

import { useActionState } from "react";
import {
  Button,
  Checkbox,
  CheckboxGroup,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui";
import { EVENT_TYPE_LABELS } from "@/lib/events";
import { EVENT_TYPES, FILE_KIND_LABELS, FILE_KINDS } from "@/lib/content-admin";
import { VILLAGES } from "@/lib/money-entry";
import { VILLAGE_LABELS } from "@/lib/places";
import {
  FileInput,
  Fieldset,
  PhotoFields,
  Result,
  tickedOf,
  valueOf,
  type ConsentOption,
  type FormState,
} from "../../_components/form-bits";
import {
  addEventPhoto,
  addUpdatePhoto,
  createEvent,
  createUpdate,
  saveEvent,
  saveUpdate,
  uploadFile,
} from "../actions";

function sentList(state: FormState, name: string): string[] | null {
  const v = state.values?.[name];
  if (v === undefined) return null;
  return Array.isArray(v) ? v : [v];
}

// ---------------------------------------------------------------------------
// News posts
// ---------------------------------------------------------------------------

export type UpdateFormInitial = {
  id: string;
  title: string;
  body: string;
  projectId: string | null;
  villages: string[];
  videoUrl: string | null;
  published: boolean;
  isSample: boolean;
};

export function UpdateForm({
  initial,
  projects,
  defaultProjectId,
  needsProject,
}: {
  initial: UpdateFormInitial | null;
  projects: readonly { id: string; name: string }[];
  defaultProjectId?: string | null;
  needsProject: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    initial ? saveUpdate : createUpdate,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const villages = sentList(state, "villages") ?? initial?.villages ?? [];
  return (
    <form action={action} key={state.attempt ?? 0} className="flex flex-col gap-5">
      <Result state={state} />
      {initial ? <input type="hidden" name="updateId" value={initial.id} /> : null}
      <TextField
        name="title"
        label="Title"
        hint="Plain and short, like “Court floor poured”."
        defaultValue={valueOf(state, "title", initial?.title)}
        error={errors.title}
        required
      />
      <TextAreaField
        name="body"
        label="The post"
        hint={
          <>
            Short and plain. A blank line starts a new paragraph. <strong>**Bold**</strong>, “- ” at
            the start of a line for a list, “## ” for a small heading, and [words](https://link) for
            a link. Never name workers or children without consent.
          </>
        }
        rows={12}
        defaultValue={valueOf(state, "body", initial?.body)}
        error={errors.body}
        required
      />
      <SelectField
        name="projectId"
        label="About which project"
        defaultValue={valueOf(state, "projectId", initial?.projectId ?? defaultProjectId ?? "")}
        placeholder={needsProject ? "Choose one of your projects" : "Not about one project"}
        options={projects.map((p) => ({ value: p.id, label: p.name }))}
        error={errors.projectId}
      />
      <TextField
        name="videoUrl"
        type="url"
        label="Facebook video (optional)"
        hint="On Facebook, open the video, press Share, then Copy link, and paste it here. It shows on the post's page and plays only when someone taps it, to save their data."
        inputMode="url"
        defaultValue={valueOf(state, "videoUrl", initial?.videoUrl)}
        error={errors.videoUrl}
      />
      <CheckboxGroup legend="Villages it is about (optional)">
        {VILLAGES.map((v) => (
          <Checkbox
            key={v}
            id={`update-village-${v}`}
            name="villages"
            value={v}
            label={VILLAGE_LABELS[v]}
            defaultChecked={villages.includes(v)}
          />
        ))}
      </CheckboxGroup>
      <Checkbox
        name="isSample"
        label="This is SAMPLE content"
        defaultChecked={tickedOf(state, "isSample", initial?.isSample ?? false)}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="intent" value="publish" loading={pending}>
          {initial?.published ? "Save (stays published)" : "Publish"}
        </Button>
        <Button type="submit" name="intent" value="draft" variant="secondary" disabled={pending}>
          {initial?.published ? "Unpublish: back to draft" : "Save as draft"}
        </Button>
      </div>
    </form>
  );
}

export function AddUpdatePhotoForm({
  updateId,
  consents,
  today,
}: {
  updateId: string;
  consents: readonly ConsentOption[];
  today: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addUpdatePhoto, {});
  return (
    <form action={action} key={state.attempt ?? 0} className="flex flex-col gap-4">
      <Result state={state} />
      <input type="hidden" name="updateId" value={updateId} />
      <PhotoFields state={state} consents={consents} today={today} idPrefix="update-photo" />
      <Button type="submit" variant="secondary" loading={pending} className="self-start">
        Save photo
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export function AddEventPhotoForm({
  eventId,
  consents,
  today,
}: {
  eventId: string;
  consents: readonly ConsentOption[];
  today: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addEventPhoto, {});
  return (
    <form action={action} key={state.attempt ?? 0} className="flex flex-col gap-4">
      <Result state={state} />
      <input type="hidden" name="eventId" value={eventId} />
      <PhotoFields state={state} consents={consents} today={today} idPrefix="event-photo" />
      <Button type="submit" variant="secondary" loading={pending} className="self-start">
        Save photo
      </Button>
    </form>
  );
}

export type EventFormInitial = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  startDay: string;
  startTime: string;
  endDay: string;
  endTime: string;
  place: string;
  village: string | null;
  audience: string | null;
  organiser: string;
  contactName: string | null;
  contactPhone: string | null;
  isFree: boolean;
  dateToConfirm: boolean;
  approved: boolean;
  recap: string | null;
  isSample: boolean;
};

export function EventForm({ initial }: { initial: EventFormInitial | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    initial ? saveEvent : createEvent,
    {},
  );
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} key={state.attempt ?? 0} className="flex flex-col gap-6">
      <Result state={state} />
      {initial ? <input type="hidden" name="eventId" value={initial.id} /> : null}
      <Fieldset legend="What">
        <TextField
          name="title"
          label="Event name"
          defaultValue={valueOf(state, "title", initial?.title)}
          error={errors.title}
          required
        />
        <SelectField
          name="type"
          label="Kind of event"
          defaultValue={valueOf(state, "type", initial?.type)}
          placeholder="Choose one"
          options={EVENT_TYPES.map((t) => ({ value: t, label: EVENT_TYPE_LABELS[t] }))}
          error={errors.type}
        />
        <TextAreaField
          name="description"
          label="About it (optional)"
          rows={3}
          defaultValue={valueOf(state, "description", initial?.description)}
          error={errors.description}
        />
        <TextField
          name="audience"
          label="Who it is for (optional)"
          hint="Like “Youths 12 to 18” or “Everyone”."
          defaultValue={valueOf(state, "audience", initial?.audience)}
          error={errors.audience}
        />
        <Checkbox
          name="isFree"
          label="Free to attend"
          defaultChecked={tickedOf(state, "isFree", initial?.isFree ?? true)}
        />
      </Fieldset>
      <Fieldset legend="When (Dominica time)">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="startDay"
            type="date"
            label="Day"
            defaultValue={valueOf(state, "startDay", initial?.startDay)}
            error={errors.startDay}
            required
          />
          <TextField
            name="startTime"
            type="time"
            label="Starts"
            defaultValue={valueOf(state, "startTime", initial?.startTime)}
            error={errors.startTime}
            required
          />
          <TextField
            name="endDay"
            type="date"
            label="Ends on another day? (optional)"
            defaultValue={valueOf(state, "endDay", initial?.endDay)}
            error={errors.endDay}
          />
          <TextField
            name="endTime"
            type="time"
            label="Ends (optional)"
            defaultValue={valueOf(state, "endTime", initial?.endTime)}
            error={errors.endTime}
          />
        </div>
        <Checkbox
          name="dateToConfirm"
          label="Date to be confirmed"
          hint="Planned for this month, but the day may change. The site shows the month only, with no calendar button, until you untick this."
          defaultChecked={tickedOf(state, "dateToConfirm", initial?.dateToConfirm ?? false)}
        />
      </Fieldset>
      <Fieldset legend="Where and who">
        <TextField
          name="place"
          label="Place"
          defaultValue={valueOf(state, "place", initial?.place)}
          error={errors.place}
          required
        />
        <SelectField
          name="village"
          label="Village"
          defaultValue={valueOf(state, "village", initial?.village)}
          placeholder="Not in one village"
          options={VILLAGES.map((v) => ({ value: v, label: VILLAGE_LABELS[v] }))}
        />
        <TextField
          name="organiser"
          label="Organiser"
          hint="A group or business. Named in public."
          defaultValue={valueOf(state, "organiser", initial?.organiser)}
          error={errors.organiser}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="contactName"
            label="Contact person (optional)"
            hint="Shown in public: only with their agreement."
            defaultValue={valueOf(state, "contactName", initial?.contactName)}
            error={errors.contactName}
          />
          <TextField
            name="contactPhone"
            label="Contact phone (optional)"
            type="tel"
            hint="Shown in public: never a private number without agreement."
            defaultValue={valueOf(state, "contactPhone", initial?.contactPhone)}
            error={errors.contactPhone}
          />
        </div>
      </Fieldset>
      <TextAreaField
        name="recap"
        label="Recap, after it happened (optional)"
        hint="How it went, in a few lines. Shown under Past events."
        rows={3}
        defaultValue={valueOf(state, "recap", initial?.recap)}
        error={errors.recap}
      />
      <Checkbox
        name="approved"
        label="Approved: show it on the Events page"
        hint="Events sent in by the public stay hidden until someone approves them."
        defaultChecked={tickedOf(state, "approved", initial?.approved ?? true)}
      />
      <Checkbox
        name="isSample"
        label="This is SAMPLE content"
        defaultChecked={tickedOf(state, "isSample", initial?.isSample ?? false)}
      />
      <Button type="submit" loading={pending} className="self-start">
        {initial ? "Save event" : "Add event"}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Documents (PDF)
// ---------------------------------------------------------------------------

export function UploadFileForm({
  projects,
}: {
  projects: readonly { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(uploadFile, {});
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} key={state.attempt ?? 0} className="flex flex-col gap-4">
      <Result state={state} />
      <FileInput
        id="doc-file"
        name="file"
        label="PDF file"
        hint="Up to 10 MB. Its hidden details (author, software, dates) are removed when it is saved."
        accept="application/pdf"
        error={errors.file}
        required
      />
      <TextField
        id="doc-title"
        name="title"
        label="Title"
        hint="What people will see, like “Letter to the Ministry of Public Works, 2 Nov 2026”."
        defaultValue={state.message ? "" : valueOf(state, "title")}
        error={errors.title}
        required
      />
      <SelectField
        id="doc-kind"
        name="kind"
        label="Kind of document"
        defaultValue={state.message ? "" : valueOf(state, "kind")}
        placeholder="Choose one"
        options={FILE_KINDS.map((k) => ({ value: k, label: FILE_KIND_LABELS[k] }))}
        error={errors.kind}
      />
      <SelectField
        id="doc-project"
        name="projectId"
        label="About which project (optional)"
        defaultValue={state.message ? "" : valueOf(state, "projectId")}
        placeholder="Not about one project"
        options={projects.map((p) => ({ value: p.id, label: p.name }))}
        error={errors.projectId}
      />
      <Checkbox
        id="doc-publish"
        name="publish"
        label="Make it public now"
        hint="Check it has no private phone numbers, home addresses or ID numbers first."
      />
      <Button type="submit" variant="secondary" loading={pending} className="self-start">
        Upload
      </Button>
    </form>
  );
}
