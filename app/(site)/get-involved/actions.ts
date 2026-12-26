"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { clientIp, isHoneypotTripped } from "@/lib/contact";
import { senderHash } from "@/lib/contact.server";
import {
  parseIdea,
  parseReport,
  parseVolunteer,
  sentValues,
  type FieldErrors,
  type FormValues,
  type GetInvolvedForm,
} from "@/lib/get-involved";
import {
  checkGetInvolvedRate,
  notifyStaff,
  reportSummary,
  saveIdea,
  saveReport,
  saveVolunteer,
} from "@/lib/get-involved.server";
import { VILLAGE_LABELS } from "@/lib/places";
import { TURNSTILE_FIELD, turnstileConfig, verifyTurnstile } from "@/lib/turnstile";
import { cleanImage, UploadProblem, type CleanImage } from "@/lib/upload-images";

export type GetInvolvedState = {
  sent?: boolean;
  /** Report a problem: its number, for "Your report is #12". */
  number?: number;
  error?: string;
  fieldErrors?: FieldErrors;
  values?: FormValues;
};

const BUTTON: Record<GetInvolvedForm, string> = {
  volunteer: "Sign me up",
  idea: "Send the idea",
  report: "Send the report",
};

/**
 * The checks every Get involved form shares, as on the contact form: Turnstile if it is on,
 * then the rate limit per sender and for everyone. Null = go ahead (with the sender's hash).
 */
async function spamCheck(
  kind: GetInvolvedForm,
  form: FormData,
): Promise<{ hash: string } | { error: string }> {
  const ip = clientIp(await headers());
  const turnstile = turnstileConfig();
  if (
    turnstile.enabled &&
    !(await verifyTurnstile(turnstile.secret, form.get(TURNSTILE_FIELD), ip))
  ) {
    return {
      error: `The robot check didn't work. Please tick it again, then press ${BUTTON[kind]}.`,
    };
  }
  const hash = senderHash(ip);
  const verdict = await checkGetInvolvedRate(kind, hash);
  if (verdict === "ok") return { hash };
  return {
    error:
      verdict === "busy"
        ? "Lots of messages are arriving just now. Please try again in an hour."
        : "You have sent several in a short while. Please wait a little, or use the contact form.",
  };
}

const TRY_AGAIN = "It couldn't be sent just now. Please try again in a few minutes.";

/** Volunteer sign-up: saved to the private list, with the words the person agreed to. */
export async function signUpVolunteer(
  _prev: GetInvolvedState,
  form: FormData,
): Promise<GetInvolvedState> {
  if (isHoneypotTripped(form)) return { sent: true };
  const parsed = parseVolunteer(form);
  if (!parsed.ok) return { fieldErrors: parsed.errors, values: parsed.values };
  const values = sentValues(form);
  try {
    const check = await spamCheck("volunteer", form);
    if ("error" in check) return { values, error: check.error };
    const id = await saveVolunteer(parsed.value, check.hash);
    const village = parsed.value.village;
    after(() =>
      notifyStaff(
        "volunteer",
        village ? `a new sign-up from ${VILLAGE_LABELS[village]}` : "a new sign-up",
        `/admin/volunteers#volunteer-${id}`,
      ),
    );
  } catch (error) {
    console.error("Get involved: could not save a volunteer sign-up", error);
    return { values, error: TRY_AGAIN };
  }
  return { sent: true };
}

/** The ideas box: saved privately for the team to read. */
export async function sendIdea(_prev: GetInvolvedState, form: FormData): Promise<GetInvolvedState> {
  if (isHoneypotTripped(form)) return { sent: true };
  const parsed = parseIdea(form);
  if (!parsed.ok) return { fieldErrors: parsed.errors, values: parsed.values };
  const values = sentValues(form);
  try {
    const check = await spamCheck("idea", form);
    if ("error" in check) return { values, error: check.error };
    const id = await saveIdea(parsed.value, check.hash);
    after(() => notifyStaff("idea", "a new idea", `/admin/ideas#idea-${id}`));
  } catch (error) {
    console.error("Get involved: could not save an idea", error);
    return { values, error: TRY_AGAIN };
  }
  return { sent: true };
}

/**
 * Report a problem: the photo is cleaned first (location data and every other hidden
 * detail stripped, re-encoded), then the report is saved, hidden until staff publish it.
 */
export async function reportProblem(
  _prev: GetInvolvedState,
  form: FormData,
): Promise<GetInvolvedState> {
  if (isHoneypotTripped(form)) return { sent: true };
  const parsed = parseReport(form);
  const values = sentValues(form);
  const file = form.get("photo");
  const hasFile = file instanceof File && file.size > 0;
  const fileAgain: FieldErrors = hasFile
    ? { photo: "Choose the photo again (it isn't kept after a mistake)." }
    : {};
  if (!parsed.ok) return { fieldErrors: { ...parsed.errors, ...fileAgain }, values };

  let photo: CleanImage | null = null;
  if (hasFile) {
    try {
      photo = await cleanImage(Buffer.from(await file.arrayBuffer()));
    } catch (error) {
      if (error instanceof UploadProblem) {
        return {
          fieldErrors: { photo: `${error.message} Or send the report without a photo.` },
          values,
        };
      }
      console.error("Get involved: could not read a report's photo", error);
      return {
        fieldErrors: { photo: "That photo couldn't be read. Try another, or send it without one." },
        values,
      };
    }
  }

  try {
    const check = await spamCheck("report", form);
    if ("error" in check) return { values, error: check.error, fieldErrors: fileAgain };
    const saved = await saveReport(parsed.value, photo, check.hash);
    const summary = reportSummary(parsed.value, saved.number);
    after(() => notifyStaff("report", summary, `/admin/issues/${saved.number}`));
    return { sent: true, number: saved.number };
  } catch (error) {
    console.error("Get involved: could not save a report", error);
    return { values, error: TRY_AGAIN, fieldErrors: fileAgain };
  }
}
