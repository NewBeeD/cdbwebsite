import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth/staff";
import { SetPasswordForm } from "./set-password-form";

export const metadata: Metadata = { title: "Choose a password" };

// Reached from an invite or password-reset email (through /admin/auth/confirm),
// or by a signed-in staff member who wants a new password.
export default function SetPasswordPage() {
  return (
    <main className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold">Choose a password</h1>
      <p className="mt-2 text-ink-muted">
        Use at least 12 characters. A short sentence you will remember works well, like
        &ldquo;breadfruit season in Bioche&rdquo;. Don&rsquo;t reuse a password from another site.
      </p>
      <Suspense fallback={<p className="mt-6">Checking your link…</p>}>
        <SignedInOnly />
      </Suspense>
    </main>
  );
}

async function SignedInOnly() {
  if (!(await getAuthSession())) redirect("/admin/sign-in?reason=link-expired");
  return <SetPasswordForm />;
}
