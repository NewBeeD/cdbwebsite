import { describe, expect, it } from "vitest";
import { parseInline, parseRichText, plainText, safeHref } from "./rich-text";

describe("rich text for news posts", () => {
  it("splits paragraphs on blank lines and keeps line breaks inside one", () => {
    expect(parseRichText("One\ntwo\n\nThree")).toEqual([
      {
        type: "paragraph",
        content: [[{ type: "text", text: "One" }], [{ type: "text", text: "two" }]],
      },
      { type: "paragraph", content: [[{ type: "text", text: "Three" }]] },
    ]);
  });

  it("reads headings, bullet and numbered lists", () => {
    const blocks = parseRichText("## This week\n- Cement\n- Sand\n1. First\n2. Second");
    expect(blocks.map((b) => b.type)).toEqual(["heading", "list", "list"]);
    expect(blocks[1]).toMatchObject({
      ordered: false,
      items: [[{ text: "Cement" }], [{ text: "Sand" }]],
    });
    expect(blocks[2]).toMatchObject({ ordered: true });
  });

  it("reads bold words and safe links only", () => {
    expect(parseInline("A **big** day, see [the court](/projects/bioche-court).")).toEqual([
      { type: "text", text: "A " },
      { type: "bold", text: "big" },
      { type: "text", text: " day, see " },
      { type: "link", text: "the court", href: "/projects/bioche-court" },
      { type: "text", text: "." },
    ]);
    expect(parseInline("[x](javascript:alert(1))")[0]).toEqual({
      type: "text",
      text: "[x](javascript:alert(1))",
    });
  });

  it("never lets HTML through: it is just text", () => {
    expect(parseRichText("<script>alert(1)</script>")).toEqual([
      { type: "paragraph", content: [[{ type: "text", text: "<script>alert(1)</script>" }]] },
    ]);
  });

  it("allows web links and site paths, nothing else", () => {
    expect(safeHref("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHref("/events")).toBe("/events");
    expect(safeHref("//evil.example")).toBeNull();
    expect(safeHref("data:text/html,x")).toBeNull();
  });

  it("gives plain words for previews", () => {
    expect(plainText("## Hi\n**Bold** and [link](/x)\n\n- one")).toBe("Hi Bold and link one");
  });
});
