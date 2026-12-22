import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/staff";
import { ComingSoon } from "../_components/coming-soon";

export const metadata: Metadata = { title: "Money" };

export default async function Page() {
  await requireStaff("money");
  return (
    <ComingSoon section="money">
      Money entry, approvals, corrections and bank reconciliation arrive in the next build step.
    </ComingSoon>
  );
}
