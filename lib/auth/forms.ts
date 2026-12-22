// Small, pure helpers for the sign-in and staff forms (unit-tested).
import { isRole, sortRoles, type Role } from "./roles";

/**
 * Only follow a "next" link back into /admin on this site. Anything else (another site,
 * "//evil.example", a backslash trick) falls back to the dashboard.
 */
export function safeAdminPath(next: unknown, fallback = "/admin"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/admin")) return fallback;
  if (next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f]/.test(next)) {
    return fallback;
  }
  // "/administrator" is not an admin page.
  if (next !== "/admin" && !/^\/admin[/?#]/.test(next)) return fallback;
  return next;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normaliseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return EMAIL.test(email) && email.length <= 254 ? email : null;
}

export const MIN_PASSWORD_LENGTH = 12;

export function passwordProblem(password: unknown, confirm: unknown): string | null {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters. A short sentence is easy to remember.`;
  }
  if (password.length > 72) return "Use 72 characters or fewer.";
  if (password !== confirm) return "The two passwords don't match.";
  return null;
}

/** A 6-digit code from an authenticator app. Spaces are ignored ("123 456"). */
export function parseTotpCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.replace(/\s+/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

export function parseRoles(values: readonly unknown[]): Role[] {
  return sortRoles(values.filter(isRole));
}

export type StaffForm = { email: string; displayName: string; roles: Role[] };

export type FormResult<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

export function parseInviteForm(form: FormData): FormResult<StaffForm> {
  const errors: Record<string, string> = {};
  const email = normaliseEmail(form.get("email"));
  if (!email) errors.email = "Enter a full email address, like name@example.com.";

  const rawName = form.get("displayName");
  const displayName = typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  if (!displayName) errors.displayName = "Enter the name to show beside their work.";
  else if (displayName.length > 80) errors.displayName = "Use 80 characters or fewer.";

  const roles = parseRoles(form.getAll("roles"));
  if (!roles.length) errors.roles = "Choose at least one role.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { email: email!, displayName, roles } };
}
