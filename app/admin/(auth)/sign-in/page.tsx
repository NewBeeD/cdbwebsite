import type { Metadata } from "next";
import { Suspense } from "react";
import { Banner, Link } from "@/components/ui";
import { safeAdminPath } from "@/lib/auth/forms";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

const REASONS: Record<string, { variant: "info" | "warning"; title: string; body: string }> = {
  "signed-out": { variant: "info", title: "You are signed out.", body: "See you next time." },
  "no-access": {
    variant: "warning",
    title: "This login has no admin access.",
    body: "It isn't set up as a staff account, or it was switched off. Ask the admin.",
  },
  "link-expired": {
    variant: "warning",
    title: "That link has expired or was already used.",
    body: "Sign in below, or ask for a new link.",
  },
};

export default function SignInPage({ searchParams }: PageProps<"/admin/sign-in">) {
  return (
    <main className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold">Staff sign in</h1>
      <p className="mt-2 text-ink-muted">
        For the campaign team only. There is no public sign-up: the admin sends you an invite.
      </p>
      <Suspense fallback={<SignInForm next="/admin" />}>
        <SignInWithParams searchParams={searchParams} />
      </Suspense>
      <p className="mt-6">
        <Link href="/admin/forgot-password">Forgot your password?</Link>
      </p>
    </main>
  );
}

async function SignInWithParams({
  searchParams,
}: {
  searchParams: PageProps<"/admin/sign-in">["searchParams"];
}) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const reason = REASONS[one(params.reason) ?? ""];
  return (
    <>
      {reason ? (
        <Banner variant={reason.variant} title={reason.title} className="mt-6">
          {reason.body}
        </Banner>
      ) : null}
      <SignInForm next={safeAdminPath(one(params.next))} />
    </>
  );
}
