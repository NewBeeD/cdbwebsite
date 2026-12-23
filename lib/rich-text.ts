// The simple rich text of news posts, pure and unit-tested. Staff type plain text with a
// few marks, the kind WhatsApp users know already:
//
//   A blank line starts a new paragraph.
//   ## A heading
//   - a list item        (or "* a list item")
//   1. a numbered item
//   **bold words**
//   [link words](https://example.com) or [words](/projects/bioche-court)
//
// Nothing else is special, and no HTML is ever passed through: the result is data that
// components/content/RichText.tsx turns into React elements.

export type Inline =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "link"; text: string; href: string };

export type Block =
  | { type: "paragraph"; content: Inline[][] }
  | { type: "heading"; content: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] };

/** Only web links and paths on this site; anything else (javascript:, data:) stays text. */
export function safeHref(raw: string): string | null {
  const href = raw.trim();
  if (/^\/(?!\/)[^\s\\]*$/.test(href)) return href;
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const INLINE = /\*\*([^*\n]+?)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** Bold words and links inside one line. */
export function parseInline(line: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  const push = (part: Inline) => {
    const prev = out[out.length - 1];
    if (part.type === "text" && prev?.type === "text") prev.text += part.text;
    else if (part.type !== "text" || part.text) out.push(part);
  };
  for (const m of line.matchAll(INLINE)) {
    push({ type: "text", text: line.slice(last, m.index) });
    if (m[1] !== undefined) {
      push({ type: "bold", text: m[1] });
    } else {
      const href = safeHref(m[3]);
      push(href ? { type: "link", text: m[2], href } : { type: "text", text: m[0] });
    }
    last = m.index + m[0].length;
  }
  push({ type: "text", text: line.slice(last) });
  return out;
}

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d{1,3}[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,3}\s+(.*)$/;

/** A post's text as blocks. Lines in one paragraph keep their line breaks. */
export function parseRichText(text: string): Block[] {
  const blocks: Block[] = [];
  const chunks = text.replace(/\r\n?/g, "\n").split(/\n\s*\n/);
  for (const chunk of chunks) {
    const lines = chunk.split("\n").filter((l) => l.trim() !== "");
    let para: Inline[][] = [];
    const flush = () => {
      if (para.length) blocks.push({ type: "paragraph", content: para });
      para = [];
    };
    for (const line of lines) {
      const heading = HEADING.exec(line);
      const bullet = BULLET.exec(line);
      const numbered = bullet ? null : NUMBERED.exec(line);
      if (heading) {
        flush();
        blocks.push({ type: "heading", content: parseInline(heading[1].trim()) });
      } else if (bullet || numbered) {
        flush();
        const ordered = Boolean(numbered);
        const item = parseInline((bullet ?? numbered)![1].trim());
        const prev = blocks[blocks.length - 1];
        if (prev?.type === "list" && prev.ordered === ordered) prev.items.push(item);
        else blocks.push({ type: "list", ordered, items: [item] });
      } else {
        para.push(parseInline(line.trim()));
      }
    }
    flush();
  }
  return blocks;
}

/** The words without marks, for link previews and WhatsApp share text. */
export function plainText(text: string): string {
  return parseRichText(text)
    .flatMap((b) =>
      b.type === "paragraph" ? b.content : b.type === "heading" ? [b.content] : b.items,
    )
    .map((line) => line.map((p) => p.text).join(""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
