import { describe, expect, it } from "vitest";
import { pageMetadata } from "./metadata";

describe("pageMetadata", () => {
  it("builds a full link preview for a page", () => {
    const m = pageMetadata({ title: "Projects", description: "Every project.", path: "/projects" });
    expect(m.title).toBe("Projects");
    expect(m.alternates).toEqual({ canonical: "/projects" });
    expect(m.openGraph).toMatchObject({
      url: "/projects",
      title: "Projects | Danphil Daniel",
      description: "Every project.",
      images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
    });
    expect(m.twitter).toMatchObject({
      card: "summary_large_image",
      images: [{ url: "/twitter-image" }],
    });
  });

  it("uses the slogan on the home page and leaves a page's own image to its files", () => {
    const home = pageMetadata({ path: "/" });
    expect(home.title).toBeUndefined();
    expect(home.openGraph?.title).toBe("Danphil Daniel: Less talk. More service.");

    const project = pageMetadata({
      title: "Court",
      path: "/projects/x",
      ownImage: true,
    });
    // Next.js fills these in from the route's own opengraph-image / twitter-image files
    // only when the page leaves the key out entirely.
    expect(project.openGraph).not.toHaveProperty("images");
    expect(project.twitter).not.toHaveProperty("images");
    expect(project.openGraph?.title).toBe("Court | Danphil Daniel");
  });
});
