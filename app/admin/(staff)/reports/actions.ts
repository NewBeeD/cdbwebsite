"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { canPublishReport } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { LAST_UPDATED_TAG } from "@/lib/last-updated.server";
import { refusalMessage } from "@/lib/money-admin.server";
import { dominicaToday } from "@/lib/money-entry";
import { PUBLIC_DATA_TAG } from "@/lib/public-data";
import { saveReports } from "@/lib/reports.server";
import { parseReportRequest, reportQuery, REPORTS_ADMIN_PATH } from "@/lib/reports";

/**
 * Make the month's full report and notice-board summary, save both and list them on Every
 * Dollar. A plain form post (works without JavaScript); the answer comes back in the URL.
 */
export async function publishReports(form: FormData): Promise<void> {
  const staff = await requireStaff("reports");
  const parsed = parseReportRequest(form, dominicaToday());
  if (!parsed.ok) {
    redirect(
      `${REPORTS_ADMIN_PATH}?error=${encodeURIComponent(Object.values(parsed.errors).join(" "))}`,
    );
  }
  const req = parsed.value;
  const back = `${REPORTS_ADMIN_PATH}?${reportQuery(req)}`;
  if (!canPublishReport(staff.roles, req.books)) {
    redirect(
      `${back}&error=${encodeURIComponent("Publishing reports is the treasurer's or admin's job. You can still preview them.")}`,
    );
  }
  try {
    await saveReports(staff, req);
  } catch (error) {
    const reason = refusalMessage(error);
    if (!reason) console.error("Saving the monthly report failed", error);
    redirect(
      `${back}&error=${encodeURIComponent(reason ?? "The report couldn't be saved. Try again.")}`,
    );
  }
  updateTag(PUBLIC_DATA_TAG);
  updateTag(LAST_UPDATED_TAG);
  redirect(`${back}&saved=1`);
}
