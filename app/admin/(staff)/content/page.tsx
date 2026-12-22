import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/staff";
import { ComingSoon } from "../_components/coming-soon";

export const metadata: Metadata = { title: "News and events" };

export default async function Page() {
  await requireStaff("content");
  return (
    <ComingSoon section="content">
      Updates, events and documents arrive in a later build step.
    </ComingSoon>
  );
}
