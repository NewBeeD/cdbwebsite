"use client";

import { useActionState } from "react";
import { Button, SelectField, TextAreaField } from "@/components/ui";
import { IDEA_STATUS_LABELS, IDEA_STATUSES, LIMITS, type IdeaStatus } from "@/lib/get-involved";
import { Result, valueOf, type FormState } from "../_components/form-bits";
import { saveIdeaReview } from "./actions";

/** What became of an idea: its status, a private note, and the project it became. */
export function IdeaReviewForm({
  id,
  status,
  staffNote,
  projectId,
  projects,
}: {
  id: string;
  status: IdeaStatus;
  staffNote: string | null;
  projectId: string | null;
  projects: readonly { id: string; name: string }[];
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(saveIdeaReview, {});
  const errors = state.fieldErrors ?? {};
  return (
    <form key={state.attempt ?? 0} action={run} className="flex flex-col gap-3">
      <Result state={state} />
      <input type="hidden" name="ideaId" value={id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          id={`status-${id}`}
          name="status"
          label="Status"
          options={IDEA_STATUSES.map((s) => ({ value: s, label: IDEA_STATUS_LABELS[s] }))}
          defaultValue={valueOf(state, "status", status)}
          error={errors.status}
        />
        <SelectField
          id={`project-${id}`}
          name="projectId"
          label="Became the project (optional)"
          options={projects.map((p) => ({ value: p.id, label: p.name }))}
          placeholder="No project"
          defaultValue={valueOf(state, "projectId", projectId)}
          error={errors.projectId}
        />
      </div>
      <TextAreaField
        id={`staffNote-${id}`}
        name="staffNote"
        label="Note for the team (private)"
        rows={2}
        maxLength={LIMITS.note}
        defaultValue={valueOf(state, "staffNote", staffNote)}
        error={errors.staffNote}
      />
      <Button type="submit" size="sm" loading={pending} className="self-start">
        Save
      </Button>
    </form>
  );
}
