import type { Metadata } from "next";
import NextLink from "next/link";
import { PaintedBand } from "@/components/ui";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin | Danphil Daniel" },
  robots: { index: false, follow: false },
};

// The frame every /admin page shares. Static, so it shows at once; the parts that
// depend on who is signed in stream in below it.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PaintedBand as="header">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="paint text-2xl leading-none">
            <NextLink
              href="/admin"
              className="inline-flex min-h-11 items-center text-inherit no-underline"
            >
              Admin
            </NextLink>
          </p>
          <NextLink href="/" className="inline-flex min-h-11 items-center text-inherit">
            Back to the public site
          </NextLink>
        </div>
      </PaintedBand>
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</div>
    </div>
  );
}
