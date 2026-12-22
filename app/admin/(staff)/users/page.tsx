import type { Metadata } from "next";
import { Card, Tag } from "@/components/ui";
import { getDb } from "@/lib/db";
import { describeRoles, requiresTwoFactor, sortRoles } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { InviteForm, StaffControls } from "./staff-forms";

export const metadata: Metadata = { title: "Staff logins" };

/** Which logins have a working authenticator app, from Supabase Auth. Null if unknown. */
async function twoFactorByUser(): Promise<Map<string, boolean> | null> {
  try {
    const { data, error } = await createSupabaseAdminClient().auth.admin.listUsers({
      perPage: 1000,
    });
    if (error) return null;
    return new Map(
      data.users.map((u) => [u.id, (u.factors ?? []).some((f) => f.status === "verified")]),
    );
  } catch {
    return null;
  }
}

export default async function UsersPage() {
  const me = await requireStaff("users");
  const [people, twoFactor] = await Promise.all([
    getDb().user.findMany({
      orderBy: [{ active: "desc" }, { displayName: "asc" }],
      select: { id: true, email: true, displayName: true, roles: true, active: true },
    }),
    twoFactorByUser(),
  ]);

  return (
    <main className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold">Staff logins</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          Everyone gets their own login: no shared passwords. Money roles and admins must use
          two-factor login. Nobody can approve a money entry they made, whatever their roles.
        </p>
      </header>

      <section aria-labelledby="invite-heading">
        <Card as="section" tone="ground-2">
          <h2 id="invite-heading" className="text-xl font-bold">
            Invite someone
          </h2>
          <p className="mt-1 text-ink-muted">
            They get an email with a link to choose a password. Give only the roles they need.
          </p>
          <InviteForm />
        </Card>
      </section>

      <section aria-labelledby="team-heading" className="flex flex-col gap-3">
        <h2 id="team-heading" className="text-2xl font-bold">
          The team ({people.filter((p) => p.active).length} active)
        </h2>
        <ul className="flex flex-col gap-3">
          {people.map((person) => {
            const roles = sortRoles(person.roles);
            const hasApp = twoFactor?.get(person.id);
            const twoFactorText =
              hasApp === undefined
                ? "Two-factor: unknown"
                : hasApp
                  ? "Two-factor: set up"
                  : requiresTwoFactor(roles)
                    ? "Two-factor: not set up yet (asked at next sign-in)"
                    : "Two-factor: not set up (optional)";
            return (
              <Card as="li" key={person.id} data-testid="staff-member">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <p className="text-lg font-bold">{person.displayName}</p>
                  {person.id === me.id ? <Tag>You</Tag> : null}
                  {person.active ? null : <Tag>Switched off</Tag>}
                </div>
                <p className="break-all text-ink-muted">{person.email}</p>
                <p className="mt-1">{describeRoles(roles)}</p>
                <p className="text-sm text-ink-muted">{twoFactorText}</p>
                <StaffControls
                  userId={person.id}
                  name={person.displayName}
                  roles={roles}
                  active={person.active}
                  isMe={person.id === me.id}
                  hasTwoFactor={hasApp === true}
                />
              </Card>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
