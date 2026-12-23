import type { Metadata } from "next";
import NextLink from "next/link";
import { Banner, Breadcrumbs, ButtonLink, EmptyState, SampleTag, Tag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getUpdateList } from "@/lib/content-admin.server";
import { formatDate } from "@/lib/dates";

export const metadata: Metadata = { title: "News posts" };

export default async function UpdatesAdminPage({
  searchParams,
}: PageProps<"/admin/content/updates">) {
  const staff = await requireStaff("content");
  const [updates, params] = await Promise.all([getUpdateList(staff), searchParams]);
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ href: "/admin/content", label: "News and events" }, { label: "News posts" }]}
      />
      {params.deleted ? <Banner variant="success" title="Post deleted." /> : null}
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold">News posts</h1>
        <p className="max-w-[65ch] text-ink-muted">
          A draft is seen only by staff. A published post shows on the home page and on its
          project&apos;s page.
        </p>
        <ButtonLink href="/admin/content/updates/new" className="self-start">
          Write a post
        </ButtonLink>
      </header>
      {updates.length === 0 ? (
        <EmptyState title="No posts yet">Write the first one.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y-2 divide-rule-soft">
          {updates.map((u) => (
            <li key={u.id} className="flex flex-col gap-1 py-3">
              <p className="font-bold">
                <NextLink
                  href={`/admin/content/updates/${u.id}`}
                  className="underline underline-offset-4"
                >
                  {u.title}
                </NextLink>{" "}
                {u.isSample ? <SampleTag /> : null}
              </p>
              <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <Tag>{u.status === "published" ? "Published" : "Draft"}</Tag>
                {u.publishedAt && u.status === "published" ? formatDate(u.publishedAt) : null}
                {u.project ? <span>· {u.project.name}</span> : null}
                <span>· by {u.author.displayName}</span>
                {u._count.photos ? <span>· {u._count.photos} photos</span> : null}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
