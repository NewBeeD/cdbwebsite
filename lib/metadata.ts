import type { Metadata } from "next";
import { SHARE_IMAGE_SIZE as IMAGE_SIZE, SHARE_IMAGE_TYPE } from "./og/size";
import { SITE } from "./site";

type PageMetadataInput = {
  /** The page's own title, e.g. "Projects". Omit on the home page. */
  title?: string;
  /** One or two plain sentences: shown under the link in WhatsApp and Facebook. */
  description?: string;
  /** The page's path, e.g. "/projects/bioche-court". */
  path: string;
  /**
   * True when the page's route folder has its own `opengraph-image` and `twitter-image`
   * files. The image URLs are then left for Next.js to fill in from those files: inside a
   * route group such as (site), Next.js adds a hash to their paths
   * ("opengraph-image-174ox2"), so they can't be written out here.
   */
  ownImage?: boolean;
};

/**
 * Metadata for a content page: title, description, canonical URL, and the Open Graph and
 * Twitter tags that make a good link preview. Next.js replaces (does not merge) a parent's
 * `openGraph`, including the image from its `opengraph-image` file, so every page builds
 * the whole set here and names the site's default image (made by lib/og/share-image.tsx)
 * explicitly, unless it has its own image files (`ownImage`).
 */
export function pageMetadata({
  title,
  description,
  path,
  ownImage = false,
}: PageMetadataInput): Metadata {
  const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name}: ${SITE.slogan}`;
  const desc = description ?? SITE.description;
  const alt = title ? `${title}: ${SITE.name}` : `${SITE.name}, ${SITE.title}: ${SITE.slogan}`;
  return {
    ...(title ? { title } : {}),
    description: desc,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: `${SITE.name}, ${SITE.title}`,
      locale: "en_GB",
      url: path,
      title: fullTitle,
      description: desc,
      ...(ownImage
        ? {}
        : { images: [{ url: "/opengraph-image", ...IMAGE_SIZE, alt, type: SHARE_IMAGE_TYPE }] }),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: desc,
      ...(ownImage ? {} : { images: [{ url: "/twitter-image", ...IMAGE_SIZE, alt }] }),
    },
  };
}
