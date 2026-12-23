import type { Metadata } from "next";
import NextLink from "next/link";
import { Banner, Card } from "@/components/ui";
import { canManageContent } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";

export const metadata: Metadata = { title: "News and events" };

/** The front page of News and events: posts, events and documents (a lead: posts only). */
export default async function ContentPage({ searchParams }: PageProps<"/admin/content">) {
  const staff = await requireStaff("content");
  const params = await searchParams;
  const editor = canManageContent(staff.roles);
  const parts = [
    {
      href: "/admin/content/updates",
      title: "News posts",
      text: editor
        ? "“This week in the constituency”: short posts, with photos, tagged by project and village."
        : "Posts about the projects you lead, with photos.",
    },
    ...(editor
      ? [
          {
            href: "/admin/content/events",
            title: "Events",
            text: "Community events: add them, approve ones sent in, and write a recap afterwards.",
          },
          {
            href: "/admin/content/documents",
            title: "Documents",
            text: "Letters, reports and other PDFs, public or private. Every photo is listed too.",
          },
        ]
      : []),
  ];
  return (
    <main className="flex flex-col gap-6">
      {params.denied === "edit" ? (
        <Banner variant="warning" title="That part isn't part of your role.">
          Project leads post news about their own projects. Events and documents are for editors.
        </Banner>
      ) : null}
      <h1 className="text-3xl font-bold">News and events</h1>
      <ul className="grid gap-4 md:grid-cols-3">
        {parts.map((p) => (
          <Card as="li" key={p.href} className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">
              <NextLink href={p.href} className="underline underline-offset-4">
                {p.title}
              </NextLink>
            </h2>
            <p className="text-ink-muted">{p.text}</p>
          </Card>
        ))}
      </ul>
    </main>
  );
}
