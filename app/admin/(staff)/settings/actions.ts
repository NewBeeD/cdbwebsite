"use server";

import { refresh, updateTag } from "next/cache";
import { requireStaff } from "@/lib/auth/staff";
import { parseSettings } from "@/lib/content-admin";
import { saveSettings as saveSettingsRow } from "@/lib/content-admin.server";
import { LAST_UPDATED_TAG } from "@/lib/last-updated.server";
import { SITE_SETTINGS_TAG } from "@/lib/site-settings";
import { failure, invalid, refused } from "../_components/action-helpers";
import type { FormState } from "../_components/form-bits";

/** Emergency mode, its banner message and the WhatsApp link. Admin only (and in the DB). */
export async function saveSettings(prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("settings");
  const parsed = parseSettings(form);
  if (!parsed.ok) return invalid(prev, form, parsed.errors);
  try {
    await saveSettingsRow(staff, parsed.value);
  } catch (error) {
    return refused(prev, form, failure(error, "The settings couldn't be saved. Try again."));
  }
  // The banner and the WhatsApp button read settings through a cache: drop it at once.
  updateTag(SITE_SETTINGS_TAG);
  // The emergency page dates itself from the switch and its message too.
  updateTag(LAST_UPDATED_TAG);
  refresh();
  return {
    attempt: (prev.attempt ?? 0) + 1,
    message: parsed.value.emergencyMode
      ? "Saved. Emergency mode is ON: the banner shows on every page and Emergency is first in the menu."
      : "Saved. Emergency mode is off.",
  };
}
