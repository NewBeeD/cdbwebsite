import type { Metadata } from "next";
import { Link } from "@/components/ui";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold">Forgot your password?</h1>
      <p className="mt-2 text-ink-muted">
        Enter your staff email address. We will email you a link to choose a new password.
      </p>
      <ForgotPasswordForm />
      <p className="mt-6">
        <Link href="/admin/sign-in">Back to sign in</Link>
      </p>
    </main>
  );
}
