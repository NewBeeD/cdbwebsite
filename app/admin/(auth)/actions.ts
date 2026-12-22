"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getAuthSession } from "@/lib/auth/staff";
import { normaliseEmail, parseTotpCode, passwordProblem, safeAdminPath } from "@/lib/auth/forms";
import { siteUrl } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type FormState = { error?: string; done?: boolean; email?: string };

// ---------------------------------------------------------------------------
// Sign in / sign out
// ---------------------------------------------------------------------------

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const email = normaliseEmail(form.get("email"));
  const password = form.get("password");
  if (!email || typeof password !== "string" || !password) {
    return { error: "Enter your email address and password.", email: email ?? "" };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return {
      error: "That email and password don't match a staff login. Check them and try again.",
      email,
    };
  }

  // A real login is not enough: it must be an active staff account.
  const staff = await getDb().user.findUnique({
    where: { id: data.user.id },
    select: { active: true },
  });
  if (!staff?.active) {
    await supabase.auth.signOut();
    return {
      error: "This login isn't set up for the admin area, or it was switched off. Ask the admin.",
      email,
    };
  }

  // The page itself sends money roles on to the two-factor step.
  redirect(safeAdminPath(form.get("next")));
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/admin/sign-in?reason=signed-out");
}

// ---------------------------------------------------------------------------
// Passwords
// ---------------------------------------------------------------------------

export async function requestPasswordReset(_prev: FormState, form: FormData): Promise<FormState> {
  const email = normaliseEmail(form.get("email"));
  if (!email) return { error: "Enter a full email address, like name@example.com." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl()}/admin/set-password`,
  });
  // Same answer either way, so this form can't be used to find out who has a login.
  if (error) console.error("Password reset email failed:", error.message);
  return { done: true };
}

export async function setPassword(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await getAuthSession())) redirect("/admin/sign-in?reason=link-expired");

  const password = form.get("password");
  const problem = passwordProblem(password, form.get("confirm"));
  if (problem) return { error: problem };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: password as string });
  if (error) {
    if (error.code === "insufficient_aal") redirect("/admin/two-factor?next=/admin/set-password");
    if (error.code === "same_password") {
      return { error: "That is your current password. Choose a new one." };
    }
    if (error.code === "weak_password") {
      return { error: "That password is too easy to guess. Try a longer one." };
    }
    return { error: "Your password couldn't be saved. Try again in a minute." };
  }
  redirect("/admin");
}

// ---------------------------------------------------------------------------
// Two-factor (TOTP authenticator app)
// ---------------------------------------------------------------------------

export type SetupState = FormState & { factorId?: string; qrCode?: string; secret?: string };

/** Starts setting up an authenticator app: returns the QR code to scan. */
export async function startTwoFactorSetup(): Promise<SetupState> {
  if (!(await getAuthSession())) redirect("/admin/sign-in");
  const supabase = await createSupabaseServerClient();

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { error: "Two-factor set-up couldn't start. Try again in a minute." };
  if (factors.totp.length) redirect("/admin/two-factor");

  // Clear any half-finished set-up from before, so the new QR code is the only one.
  for (const factor of factors.all) {
    if (factor.factor_type === "totp" && factor.status !== "verified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "Danphil Daniel admin",
    friendlyName: `Authenticator app ${new Date().toISOString().slice(0, 10)}`,
  });
  if (error) return { error: "Two-factor set-up couldn't start. Try again in a minute." };

  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Checks a 6-digit code: finishes set-up, or completes sign-in with an existing app. */
export async function verifyTwoFactor(prev: SetupState, form: FormData): Promise<SetupState> {
  if (!(await getAuthSession())) redirect("/admin/sign-in");

  const factorId = form.get("factorId");
  const code = parseTotpCode(form.get("code"));
  if (typeof factorId !== "string" || !factorId) {
    return { ...prev, error: "Something went wrong. Reload the page and try again." };
  }
  if (!code) return { ...prev, error: "Enter the 6-digit code from your authenticator app." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) {
    return {
      ...prev,
      error:
        "That code didn't work. Codes change every 30 seconds: enter the one showing now. " +
        "If it keeps failing, check that your phone's clock is set automatically.",
    };
  }
  redirect(safeAdminPath(form.get("next")));
}
