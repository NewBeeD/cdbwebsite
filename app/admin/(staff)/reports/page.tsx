import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/staff";
import { ComingSoon } from "../_components/coming-soon";

export const metadata: Metadata = { title: "Reports" };

export default async function Page() {
  await requireStaff("reports");
  return (
    <ComingSoon section="reports">
      The monthly report and the one-page notice-board summary arrive in a later build step.
    </ComingSoon>
  );
}
