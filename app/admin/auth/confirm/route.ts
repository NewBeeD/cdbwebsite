import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { safeAdminPath } from "@/lib/auth/forms";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Where invite and password-reset emails land. The Supabase email templates must link here:
//   {{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/admin/set-password
// (type=recovery for "Reset password"). Verifying the one-time token signs the person in,
// then they choose a password.

const LINK_TYPES: readonly EmailOtpType[] = ["invite", "recovery", "magiclink", "email"];

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  if (tokenHash && type && LINK_TYPES.includes(type)) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) redirect(safeAdminPath(params.get("next"), "/admin/set-password"));
  }
  redirect("/admin/sign-in?reason=link-expired");
}
