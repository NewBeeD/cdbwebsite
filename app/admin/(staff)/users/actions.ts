"use server";

import { refresh } from "next/cache";
import { getDb, withActor } from "@/lib/db";
import { parseInviteForm, parseRoles } from "@/lib/auth/forms";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/env";

// Admin only. Each action checks the role itself: never trust that the form was shown.

export type StaffActionState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
};

/** A switched-off login stays banned in Supabase Auth for about 100 years. */
const BANNED = "876000h";

export async function inviteStaff(
  _prev: StaffActionState,
  form: FormData,
): Promise<StaffActionState> {
  const me = await requireStaff("users");
  const parsed = parseInviteForm(form);
  if (!parsed.ok) return { fieldErrors: parsed.errors };
  const { email, displayName, roles } = parsed.value;

  const existing = await getDb().user.findUnique({ where: { email }, select: { id: true } });
  if (existing) return { fieldErrors: { email: "Someone on the team already uses this email." } };

  const auth = createSupabaseAdminClient().auth.admin;
  const { data, error } = await auth.inviteUserByEmail(email, {
    redirectTo: `${siteUrl()}/admin/set-password`,
    data: { display_name: displayName },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists") {
      return {
        fieldErrors: { email: "This email already has a login. Ask a developer to link it." },
      };
    }
    console.error("Invite failed:", error?.message);
    return { error: "The invite couldn't be sent. Try again in a few minutes." };
  }

  try {
    await withActor(me.id, (tx) =>
      tx.user.create({ data: { id: data.user.id, email, displayName, roles } }),
    );
  } catch (cause) {
    // Don't leave a login behind with no staff record.
    await auth.deleteUser(data.user.id);
    console.error("Saving the new staff member failed:", cause);
    return { error: "The invite couldn't be saved. Nothing was sent. Try again." };
  }

  refresh();
  return { message: `Invite sent to ${email}. The link works once and expires after a day.` };
}

function targetId(form: FormData): string | null {
  const id = form.get("userId");
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

export async function updateRoles(
  _prev: StaffActionState,
  form: FormData,
): Promise<StaffActionState> {
  const me = await requireStaff("users");
  const userId = targetId(form);
  if (!userId) return { error: "Something went wrong. Reload the page and try again." };

  const roles = parseRoles(form.getAll("roles"));
  if (userId === me.id && !roles.includes("admin")) {
    return { error: "You can't remove your own Admin role. Ask another admin to do it." };
  }

  await withActor(me.id, (tx) => tx.user.update({ where: { id: userId }, data: { roles } }));
  refresh();
  return { message: "Roles saved. They apply on the next page they open." };
}

export async function setActive(
  _prev: StaffActionState,
  form: FormData,
): Promise<StaffActionState> {
  const me = await requireStaff("users");
  const userId = targetId(form);
  if (!userId) return { error: "Something went wrong. Reload the page and try again." };
  const active = form.get("active") === "true";
  if (userId === me.id && !active) return { error: "You can't switch off your own login." };

  // Block the login itself first, so a switched-off person can't sign in in between.
  const { error } = await createSupabaseAdminClient().auth.admin.updateUserById(userId, {
    ban_duration: active ? "none" : BANNED,
  });
  if (error) {
    console.error("Changing the login failed:", error.message);
    return { error: "The login couldn't be changed. Try again in a few minutes." };
  }
  await withActor(me.id, (tx) => tx.user.update({ where: { id: userId }, data: { active } }));
  refresh();
  return {
    message: active ? "Login switched back on." : "Login switched off. They are signed out.",
  };
}

export async function resetTwoFactor(
  _prev: StaffActionState,
  form: FormData,
): Promise<StaffActionState> {
  const me = await requireStaff("users");
  const userId = targetId(form);
  if (!userId) return { error: "Something went wrong. Reload the page and try again." };
  if (userId === me.id) {
    return { error: "Ask another admin to reset your own two-factor login." };
  }

  const mfa = createSupabaseAdminClient().auth.admin.mfa;
  const { data, error } = await mfa.listFactors({ userId });
  if (error) return { error: "Two-factor couldn't be reset. Try again in a few minutes." };
  for (const factor of data.factors) {
    const { error: deleteError } = await mfa.deleteFactor({ userId, id: factor.id });
    if (deleteError) return { error: "Two-factor couldn't be reset. Try again in a few minutes." };
  }
  refresh();
  return {
    message: "Two-factor reset. They set up their authenticator app again at their next sign-in.",
  };
}
