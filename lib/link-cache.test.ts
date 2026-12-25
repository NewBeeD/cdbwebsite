import { describe, expect, it } from "vitest";
import { createLinkCache } from "./link-cache";

describe("createLinkCache", () => {
  it("reuses a link until its reuse time ends", () => {
    const cache = createLinkCache(1000);
    cache.set("a", "https://x/a?token=1", 0);
    expect(cache.get("a", 999)).toBe("https://x/a?token=1");
    expect(cache.get("a", 1000)).toBeNull();
    expect(cache.get("b", 0)).toBeNull();
  });

  it("forgets the oldest links once full, and on delete", () => {
    const cache = createLinkCache(1000, 2);
    cache.set("a", "1", 0);
    cache.set("b", "2", 0);
    cache.set("c", "3", 0);
    expect(cache.get("a", 1)).toBeNull();
    expect(cache.get("c", 1)).toBe("3");
    cache.delete("c");
    expect(cache.get("c", 1)).toBeNull();
  });
});
