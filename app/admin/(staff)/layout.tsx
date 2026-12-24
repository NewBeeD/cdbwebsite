import { Suspense, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { describeRoles, SECTIONS, sectionsFor } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { signOut } from "../(auth)/actions";
import { AdminNav } from "./admin-nav";

// Everything a signed-in staff member sees. Reading the login needs the request, so it
// streams in behind this boundary while the admin frame shows at once.
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p aria-live="polite">Loading…</p>}>
      <StaffFrame>{children}</StaffFrame>
    </Suspense>
  );
}

async function StaffFrame({ children }: { children: ReactNode }) {
  const staff = await requireStaff();
  const items = sectionsFor(staff.roles).map((section) => ({
    href: SECTIONS[section].href,
    label: SECTIONS[section].label,
  }));

  return (
    <>
      <section
        aria-label="Signed in"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
      >
        <p>
          <span className="font-bold">{staff.displayName}</span>
          <span className="text-ink-muted"> · </span>
          <span data-testid="staff-roles">{describeRoles(staff.roles)}</span>
        </p>
        <form action={signOut}>
          {/* Pulled left by its padding and border, so on a phone it lines up with the name above. */}
          <Button type="submit" variant="quiet" size="sm" className="-ml-[18px]">
            Sign out
          </Button>
        </form>
      </section>
      <AdminNav items={items} />
      <div className="pt-6">{children}</div>
    </>
  );
}
