import { Fragment } from "react";
import { Link } from "@/components/ui";
import { cx } from "@/lib/cx";
import { parseRichText, type Inline } from "@/lib/rich-text";

function Line({ parts }: { parts: Inline[] }) {
  return parts.map((part, i) => {
    if (part.type === "bold") return <strong key={i}>{part.text}</strong>;
    if (part.type === "link") {
      const outside = !part.href.startsWith("/");
      return (
        <Link key={i} href={part.href} {...(outside ? { rel: "noopener noreferrer" } : {})}>
          {part.text}
        </Link>
      );
    }
    return <Fragment key={i}>{part.text}</Fragment>;
  });
}

/**
 * A news post's text (lib/rich-text.ts): paragraphs, small headings, lists, bold and links.
 * Built from data, so nothing typed in can become HTML.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = parseRichText(text);
  return (
    <div className={cx("flex max-w-[65ch] flex-col gap-3 text-pretty", className)}>
      {blocks.map((block, i) => {
        if (block.type === "heading") {
          return (
            <p key={i} className="text-lg leading-snug font-bold">
              <Line parts={block.content} />
            </p>
          );
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List
              key={i}
              className={cx(
                "flex flex-col gap-1 ps-6",
                block.ordered ? "list-decimal" : "list-disc",
              )}
            >
              {block.items.map((item, j) => (
                <li key={j}>
                  <Line parts={item} />
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={i}>
            {block.content.map((line, j) => (
              <Fragment key={j}>
                {j > 0 ? <br /> : null}
                <Line parts={line} />
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
