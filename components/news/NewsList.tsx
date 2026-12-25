import { connection } from "next/server";
import { SectionUnavailable } from "@/components/home/Section";
import { EmptyState, FilterChips, Link, SampleTag, Tag } from "@/components/ui";
import type { FilterChip } from "@/components/ui";
import { CameraIcon, ChevronRightIcon, PlayIcon } from "@/components/ui/icons";
import { formatDate } from "@/lib/dates";
import {
  hasNewsFilters,
  newsHref,
  newsPostPath,
  pageCount,
  parseNewsFilters,
  postExcerpt,
  villagePhrase,
  withNewsFilter,
  type NewsFilters,
} from "@/lib/news";
import {
  getNewsPage,
  getNewsProjects,
  type NewsListItem,
  type NewsProjectOption,
} from "@/lib/news.server";
import { VILLAGE_LABELS, type Village } from "@/lib/places";

const VILLAGES: readonly Village[] = ["colihaut", "dublanc", "bioche"];
const villageChip = (v: Village) =>
  v === "dublanc" ? "Dublanc (incl. Syndicate)" : VILLAGE_LABELS[v];

/**
 * The news list: filters (village, project) as links, then one page of posts as short
 * previews. Photos and videos load only on a post's own page, to keep the list light.
 */
export async function NewsList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseNewsFilters(await searchParams);
  await connection();
  let page: Awaited<ReturnType<typeof getNewsPage>>;
  let projects: NewsProjectOption[];
  try {
    [page, projects] = await Promise.all([getNewsPage(filters), getNewsProjects()]);
  } catch (error) {
    console.error("News: could not load the list", error);
    return <SectionUnavailable what="news" />;
  }

  const filtered = hasNewsFilters(filters);
  const pages = pageCount(page.total);
  const current = Math.min(filters.page ?? 1, pages);
  const description = describe(filters, page.project);

  return (
    <>
      <Filters filters={filters} projects={projects} open={filtered} />

      <p role="status" className="mt-6 mb-4 text-lg">
        {filtered ? (
          <>
            <strong>{page.total}</strong> {page.total === 1 ? "post" : "posts"} {description}.{" "}
            <Link href={newsHref({})} className="min-h-11 items-center">
              Show all news
            </Link>
          </>
        ) : page.total > 0 ? (
          <>
            <strong>{page.total}</strong> {page.total === 1 ? "post" : "posts"}, newest first.
          </>
        ) : null}
      </p>

      {page.posts.length === 0 ? (
        filtered ? (
          <EmptyState
            title="No posts match"
            action={<Link href={newsHref({})}>Show all news</Link>}
          >
            Nothing posted {description} yet.
          </EmptyState>
        ) : (
          <EmptyState title="No news posted yet">
            Short updates on the work, every week or two, will show here.
          </EmptyState>
        )
      ) : (
        <ol className="flex flex-col gap-4">
          {page.posts.map((p) => (
            <li key={p.slug}>
              <PostPreview post={p} />
            </li>
          ))}
        </ol>
      )}

      {pages > 1 ? <Pager filters={filters} current={current} pages={pages} /> : null}
    </>
  );
}

function describe(f: NewsFilters, project: { name: string } | null): string {
  const parts: string[] = [];
  if (f.village) parts.push(villagePhrase(f.village));
  if (f.project) parts.push(`about ${project ? `“${project.name}”` : "that project"}`);
  return parts.join(", ");
}

function PostPreview({ post }: { post: NewsListItem }) {
  const href = newsPostPath(post.slug);
  return (
    <article className="flex flex-col gap-2 rounded-md border-2 border-rule-soft bg-ground p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-xl leading-snug font-bold text-balance">
          <Link href={href} className="text-ink">
            {post.title}
          </Link>
        </h2>
        {post.isSample ? <SampleTag /> : null}
      </div>
      <p className="text-sm text-ink-muted">
        Posted <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>
      </p>
      <p className="max-w-[65ch] text-pretty">{postExcerpt(post.body)}</p>
      <PostTags post={post} />
      <p className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <Link href={href} className="min-h-11 items-center font-semibold">
          Read the update
          <span className="sr-only">: {post.title}</span>
        </Link>
        {post.hasVideo ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
            <PlayIcon size={16} /> Has a video
          </span>
        ) : null}
        {post.photoCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
            <CameraIcon size={16} /> {post.photoCount} {post.photoCount === 1 ? "photo" : "photos"}
          </span>
        ) : null}
      </p>
    </article>
  );
}

/** The post's village and project tags, each a link to that part of the list. */
export function PostTags({
  post,
}: {
  post: { villages: readonly Village[]; project: { slug: string; name: string } | null };
}) {
  if (post.villages.length === 0 && !post.project) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Tags">
      {post.villages.map((v) => (
        <li key={v}>
          <Link href={newsHref({ village: v })} className="no-underline">
            <Tag>{VILLAGE_LABELS[v]}</Tag>
          </Link>
        </li>
      ))}
      {post.project ? (
        <li>
          <Link href={newsHref({ project: post.project.slug })} className="no-underline">
            <Tag>Project: {post.project.name}</Tag>
          </Link>
        </li>
      ) : null}
    </ul>
  );
}

function Filters({
  filters,
  projects,
  open,
}: {
  filters: NewsFilters;
  projects: readonly NewsProjectOption[];
  open: boolean;
}) {
  const villageChips: FilterChip[] = [
    {
      href: newsHref(withNewsFilter(filters, "village", undefined)),
      label: "All",
      selected: !filters.village,
    },
    ...VILLAGES.map((v) => ({
      href: newsHref(withNewsFilter(filters, "village", v)),
      label: villageChip(v),
      selected: filters.village === v,
    })),
  ];
  const projectChips: FilterChip[] = [
    {
      href: newsHref(withNewsFilter(filters, "project", undefined)),
      label: "All",
      selected: !filters.project,
    },
    ...projects.map((p) => ({
      href: newsHref(withNewsFilter(filters, "project", p.slug)),
      label: p.name,
      count: p.count,
      selected: filters.project === p.slug,
    })),
  ];
  return (
    <details className="group rounded-md border-2 border-rule-soft bg-ground-2" open={open}>
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 py-2 font-semibold">
        <span>
          <span className="text-action">Filter news</span>{" "}
          <span className="font-normal text-ink-muted">by village or project</span>
        </span>
        <ChevronRightIcon className="shrink-0 text-action transition-transform duration-[var(--dur-base)] ease-out group-open:rotate-90" />
      </summary>
      <div className="space-y-5 px-4 pt-1 pb-4">
        <FilterChips label="Village" chips={villageChips} />
        {projects.length > 0 ? <FilterChips label="Project" chips={projectChips} /> : null}
      </div>
    </details>
  );
}

function Pager({
  filters,
  current,
  pages,
}: {
  filters: NewsFilters;
  current: number;
  pages: number;
}) {
  return (
    <nav aria-label="More news" className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
      {current > 1 ? (
        <Link href={newsHref({ ...filters, page: current - 1 })} className="min-h-11 items-center">
          Newer posts
        </Link>
      ) : null}
      <span className="text-ink-muted">
        Page {current} of {pages}
      </span>
      {current < pages ? (
        <Link href={newsHref({ ...filters, page: current + 1 })} className="min-h-11 items-center">
          Older posts
        </Link>
      ) : null}
    </nav>
  );
}
