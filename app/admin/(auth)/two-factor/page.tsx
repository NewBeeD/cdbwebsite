import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Link } from "@/components/ui";
import { safeAdminPath } from "@/lib/auth/forms";
import { requiresTwoFactor } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TwoFactorCheck, TwoFactorSetup } from "./two-factor-forms";

export const metadata: Metadata = { title: "Two-factor login" };

export default function TwoFactorPage({ searchParams }: PageProps<"/admin/two-factor">) {
  return (
    <main className="mx-auto max-w-md">
      <Suspense fallback={<p>Loading…</p>}>
        <TwoFactor searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function TwoFactor({
  searchParams,
}: {
  searchParams: PageProps<"/admin/two-factor">["searchParams"];
}) {
  const lookup = await getStaff();
  if (lookup.status === "signed-out") redirect("/admin/sign-in");
  if (lookup.status === "no-access") redirect("/admin/sign-in?reason=no-access");
  const { staff } = lookup;

  const params = await searchParams;
  const next = safeAdminPath(Array.isArray(params.next) ? params.next[0] : params.next);
  if (staff.aal === "aal2") redirect(next);

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const factor = data?.totp[0];
  const required = requiresTwoFactor(staff.roles);

  if (factor) {
    return (
      <>
        <h1 className="text-3xl font-bold">Enter your code</h1>
        <p className="mt-2 text-ink-muted">
          Open your authenticator app and type the 6-digit code it shows for &ldquo;Danphil Daniel
          admin&rdquo;.
        </p>
        <TwoFactorCheck factorId={factor.id} next={next} />
        <p className="mt-6 text-sm text-ink-muted">
          Lost your phone? Ask the admin to reset your two-factor login, then set it up again.
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-bold">Set up two-factor login</h1>
      <p className="mt-2">
        {required
          ? "Your role handles money or runs the site, so every sign-in needs a second step: a 6-digit code from an app on your phone. Then a stolen password alone can't get in."
          : "Optional for your role: a 6-digit code from an app on your phone, on top of your password. Once it is set up, you will need it every time you sign in."}
      </p>
      <TwoFactorSetup next={next} />
      {required ? null : (
        <p className="mt-6">
          <Link href="/admin">Not now, go to the dashboard</Link>
        </p>
      )}
    </>
  );
}
