/**
 * Browser caching for files that don't change often, so a second visit on mobile data
 * downloads next to nothing (set in next.config.ts headers()).
 *
 * - /_next/static/* (scripts, styles, the font): Next.js already sends
 *   "public, max-age=31536000, immutable"; their names change with their content.
 * - public/ files keep their names when replaced (a new manifesto.pdf), so they get a day,
 *   then are re-checked in the background for a week (stale-while-revalidate).
 * - Images optimised by next/image: a month (images.minimumCacheTTL).
 * - Public photos (/files/<id>): see lib/files.server.ts (a year in Storage, links reused).
 * Pages themselves are never cached long: "Last updated" and the emergency banner must be
 * fresh.
 */

export const DAY = 60 * 60 * 24;

export const PUBLIC_FILE_CACHE = `public, max-age=${DAY}, stale-while-revalidate=${7 * DAY}`;

export const IMAGE_CACHE_SECONDS = 31 * DAY;

/** The public/ paths that get PUBLIC_FILE_CACHE. Add a folder here when public/ gains one. */
export const PUBLIC_FILE_PATHS = ["/docs/:path*", "/favicon.ico"] as const;

export function publicFileCacheHeaders() {
  return PUBLIC_FILE_PATHS.map((source) => ({
    source,
    headers: [{ key: "Cache-Control", value: PUBLIC_FILE_CACHE }],
  }));
}
