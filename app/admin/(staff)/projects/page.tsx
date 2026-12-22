import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/staff";
import { ComingSoon } from "../_components/coming-soon";

export const metadata: Metadata = { title: "Projects" };

export default async function Page() {
  await requireStaff("projects");
  return (
    <ComingSoon section="projects">
      Editing projects, milestones and advocacy actions arrives in a later build step.
    </ComingSoon>
  );
}
