"use client";

import { useActionState } from "react";
import { Button, Tag } from "@/components/ui";
import { PHOTO_STAGE_LABELS, type PhotoStage } from "@/lib/content-admin";
import { deleteDocument, publishDocument, unpublishDocument } from "../content/actions";
import {
  ActionButton,
  ConsentFields,
  DeleteForm,
  Result,
  type ConsentOption,
  type FormState,
} from "./form-bits";

export type AdminPhoto = {
  id: string;
  caption: string | null;
  stage: PhotoStage | null;
  takenOn: string | null;
  isPublic: boolean;
  showsPeople: boolean;
  consentName: string | null;
  consentWithdrawn: boolean;
};

function PublishForm({
  photo,
  consents,
  today,
  returnTo,
}: {
  photo: AdminPhoto;
  consents: readonly ConsentOption[];
  today: string;
  returnTo: string;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(publishDocument, {});
  if (!photo.showsPeople) {
    return (
      <ActionButton action={publishDocument} hidden={{ documentId: photo.id, returnTo }}>
        Show on the website
      </ActionButton>
    );
  }
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-action">
        Show on the website…
      </summary>
      <form action={run} className="mt-2 flex flex-col gap-3" key={state.attempt ?? 0}>
        <Result state={state} />
        <input type="hidden" name="documentId" value={photo.id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <ConsentFields
          state={state}
          consents={consents}
          today={today}
          idPrefix={`pub-${photo.id}`}
        />
        <Button type="submit" size="sm" loading={pending} className="self-start">
          Publish this photo
        </Button>
      </form>
    </details>
  );
}

/**
 * A list of photos with what staff need before publishing: a preview (private ones through
 * the staff-only file route), whether people are in it and whose permission covers it.
 */
export function PhotoAdminList({
  photos,
  consents,
  today,
  returnTo,
  empty = "No photos yet.",
}: {
  photos: readonly AdminPhoto[];
  consents: readonly ConsentOption[];
  today: string;
  /** This page's path: the actions come back to it. */
  returnTo: string;
  empty?: string;
}) {
  if (!photos.length) return <p className="text-ink-muted">{empty}</p>;
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {photos.map((p) => (
        <li key={p.id} className="flex flex-col gap-2 rounded-md border-2 border-rule-soft p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/admin/files/${p.id}`}
            alt={p.caption ?? "Photo"}
            loading="lazy"
            className="aspect-[4/3] w-full rounded-sm bg-track object-cover"
          />
          <div className="flex flex-wrap gap-2">
            <Tag>{p.isPublic ? "Public" : "Private"}</Tag>
            {p.stage ? <Tag>{PHOTO_STAGE_LABELS[p.stage]}</Tag> : null}
            {p.takenOn ? <Tag>Taken {p.takenOn}</Tag> : null}
          </div>
          {p.caption ? <p>{p.caption}</p> : null}
          <p className="text-sm">
            {p.showsPeople
              ? p.consentName
                ? p.consentWithdrawn
                  ? `People shown: permission from ${p.consentName} was withdrawn, so it isn't shown.`
                  : `People shown: permission from ${p.consentName} is on record.`
                : "People shown: no permission on record yet."
              : "No people in it."}
          </p>
          <div className="flex flex-col gap-2">
            {p.isPublic ? (
              <ActionButton action={unpublishDocument} hidden={{ documentId: p.id, returnTo }}>
                Hide from the website
              </ActionButton>
            ) : (
              <PublishForm photo={p} consents={consents} today={today} returnTo={returnTo} />
            )}
            <DeleteForm
              action={deleteDocument}
              hidden={{ documentId: p.id, returnTo }}
              what="this photo"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
