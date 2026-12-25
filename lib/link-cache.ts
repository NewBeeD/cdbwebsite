/**
 * A small in-process cache of signed Storage links, so a returning visitor's browser asks
 * for the SAME photo URL again and can answer from its own cache instead of downloading the
 * photo afresh (each new signed link is a new URL). A link is reused only while it still
 * has well over the redirect's cache time to live, and /files/<id> still checks the file is
 * public (and its consent stands) on every request before handing a link out.
 */
export function createLinkCache(reuseMs: number, maxEntries = 1000) {
  const links = new Map<string, { url: string; until: number }>();
  return {
    get(key: string, now: number = Date.now()): string | null {
      const hit = links.get(key);
      if (!hit) return null;
      if (now >= hit.until) {
        links.delete(key);
        return null;
      }
      return hit.url;
    },
    set(key: string, url: string, now: number = Date.now()): void {
      links.delete(key);
      links.set(key, { url, until: now + reuseMs });
      // Oldest first: drop the oldest once full.
      while (links.size > maxEntries) links.delete(links.keys().next().value!);
    },
    delete(key: string): void {
      links.delete(key);
    },
  };
}
