import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { canAccess, requiresTwoFactor, sortRoles, type Role, type Section } from "./roles";

/**
 * The ONE server-side role check. Every /admin page, Server Action and Route Handler calls
 * requireStaff() (with its section) before reading or writing anything. Hiding a menu item
 * is only a convenience; this is the gate.
 *
 * Who you are comes from the Supabase Auth session (a verified JWT). What you may do comes
 * from the `users` table, the same roles the database triggers check.
 */

export type Staff = {
  id: string;
  email: string;
  displayName: string;
  roles: Role[];
  /** aal2 once the two-factor code has been entered in this session. */
  aal: "aal1" | "aal2";
};

export type StaffLookup =
  | { status: "signed-out" }
  | { status: "no-access"; userId: string }
  | { status: "ok"; staff: Staff };

/** The signed-in Supabase user, verified (not just read from the cookie). Once per request. */
export const getAuthSession = cache(async () => {
  // A login is personal and checked against the clock: always read it at request time.
  await connection();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return { userId: claims.sub, aal: claims.aal === "aal2" ? ("aal2" as const) : ("aal1" as const) };
});

/** The signed-in staff member, or why there isn't one. Once per request. Never redirects. */
export const getStaff = cache(async (): Promise<StaffLookup> => {
  const session = await getAuthSession();
  if (!session) return { status: "signed-out" };

  const user = await getDb().user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, displayName: true, roles: true, active: true },
  });
  if (!user || !user.active) return { status: "no-access", userId: session.userId };

  return {
    status: "ok",
    staff: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: sortRoles(user.roles),
      aal: session.aal,
    },
  };
});

/** Whether this login has a working authenticator app set up (asks Supabase Auth). */
export const hasVerifiedTwoFactor = cache(async (): Promise<boolean> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.mfa.listFactors();
  return !error && (data?.totp.length ?? 0) > 0;
});

/**
 * Signed in, an active staff member, two-factor done where needed, and allowed into
 * `section`. Otherwise redirects: to sign-in, to two-factor set-up or entry, or back to the
 * dashboard with a "not part of your role" note.
 */
export async function requireStaff(section?: Section): Promise<Staff> {
  const result = await getStaff();
  if (result.status === "signed-out") redirect("/admin/sign-in");
  if (result.status === "no-access") redirect("/admin/sign-in?reason=no-access");
  const { staff } = result;

  // Money roles always need the second step. Anyone else who chose to set up an
  // authenticator app is held to it too.
  if (staff.aal !== "aal2" && (requiresTwoFactor(staff.roles) || (await hasVerifiedTwoFactor()))) {
    redirect("/admin/two-factor");
  }

  if (section && !canAccess(staff.roles, section)) redirect(`/admin?denied=${section}`);
  return staff;
}
