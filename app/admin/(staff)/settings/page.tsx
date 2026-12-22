import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/staff";
import { ComingSoon } from "../_components/coming-soon";

export const metadata: Metadata = { title: "Site settings" };

export default async function Page() {
  await requireStaff("settings");
  return (
    <ComingSoon section="settings">
      The emergency mode switch and the WhatsApp link arrive in a later build step.
    </ComingSoon>
  );
}
