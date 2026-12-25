import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { RichText } from "@/components/content/RichText";
import { UpdatePhotos } from "@/components/content/UpdatePhotos";
import { SectionLoading, SectionUnavailable } from "@/components/home/Section";
import { FacebookVideo } from "@/components/news/FacebookVideo";
import { PostTags } from "@/components/news/NewsList";
import { PageFoot, PageHeader } from "@/components/site";
import { Banner, Link, SampleTag } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { pageMetadata } from "@/lib/metadata";
import { NEWS_PATH, newsHref, newsPostPath, postExcerpt } from "@/lib/news";
import { getNewsPost, type NewsPost } from "@/lib/news.server";
import { SITE } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/news/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  await connection();
  const path = newsPostPath(slug);
  try {
    const post = await getNewsPost(slug);
    if (post) {
      return pageMetadata({ title: post.title, description: postExcerpt(post.body, 160), path });
    }
  } catch (error) {
    console.error("News post: could not load the title", error);
  }
  return pageMetadata({ title: "News", path });
}

/** One news post: its words, photos, video (loaded only when tapped) and tags. */
export default function NewsPostPage({ params }: PageProps<"/news/[slug]">) {
  return (
    <Suspense fallback={<SectionLoading what="update" className="min-h-96" />}>
      {params.then(({ slug }) => (
        <PostContent slug={slug} />
      ))}
    </Suspense>
  );
}

async function PostContent({ slug }: { slug: string }) {
  await connection();
  let post: NewsPost | null;
  try {
    post = await getNewsPost(slug);
  } catch (error) {
    console.error(`News post ${slug}: could not load`, error);
    return <SectionUnavailable what="update" />;
  }
  if (!post) notFound();
  const path = newsPostPath(post.slug);

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "News", href: NEWS_PATH },
          { label: post.title },
        ]}
        kicker={
          <span className="flex flex-wrap items-center gap-3">
            <span>
              Posted{" "}
              <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>
            </span>
            {post.isSample ? <SampleTag /> : null}
          </span>
        }
        title={post.title}
      />

      {post.isSample ? (
        <Banner variant="warning" title="Sample post, not real news" className="mb-8">
          This post is test data, so you can see how the news page works.
        </Banner>
      ) : null}

      <article className="flex flex-col gap-6">
        <RichText text={post.body} className="text-lg" />
        {post.videoUrl ? <FacebookVideo url={post.videoUrl} title={post.title} /> : null}
        <UpdatePhotos photos={post.photos} />
        <PostTags post={post} />
        {post.project ? (
          <p>
            <Link href={`/projects/${post.project.slug}`} className="min-h-11 items-center">
              About this project: {post.project.name}
            </Link>
          </p>
        ) : null}
      </article>

      <p className="mt-10">
        <Link href={newsHref({})} className="min-h-11 items-center">
          Back to all news
        </Link>
      </p>

      <PageFoot
        path={path}
        shareText={`${post.title}: ${SITE.name}`}
        contentUpdated={post.updatedAt}
      />
    </>
  );
}
