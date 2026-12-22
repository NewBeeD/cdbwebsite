import type { MDXComponents } from "mdx/types";
import type { ComponentProps } from "react";
import { Confirm, MediaPlaceholder, Todo } from "@/components/content/Marks";
import { Link } from "@/components/ui";

// How written content (content/*.mdx) looks, in the design system's own type. Required by
// @next/mdx in the App Router. Headings in content start at h2: the page owns the h1.
// Todo, Confirm and MediaPlaceholder can be used in any MDX file without an import.

function ContentLink({ href = "", children, ...rest }: ComponentProps<"a">) {
  const external = /^https?:\/\//.test(href);
  return (
    <Link href={href} external={external} prefetch={false} {...rest}>
      {children}
    </Link>
  );
}

const components = {
  h2: (props) => <h2 className="mt-10 mb-3 text-2xl font-bold text-balance" {...props} />,
  h3: (props) => <h3 className="mt-6 mb-2 text-xl font-bold text-balance" {...props} />,
  p: (props) => <p className="my-3 max-w-[65ch] text-pretty" {...props} />,
  ul: (props) => <ul className="my-3 max-w-[65ch] list-disc space-y-1.5 pl-6" {...props} />,
  ol: (props) => <ol className="my-3 max-w-[65ch] list-decimal space-y-1.5 pl-6" {...props} />,
  li: (props) => <li className="pl-1" {...props} />,
  strong: (props) => <strong className="font-bold" {...props} />,
  blockquote: (props) => (
    <blockquote
      className="my-5 max-w-[60ch] border-l-4 border-hull pl-4 text-xl font-semibold text-pretty"
      {...props}
    />
  ),
  hr: () => <hr className="my-8 border-t-2 border-rule-soft" />,
  a: ContentLink,
  Todo,
  Confirm,
  MediaPlaceholder,
} satisfies MDXComponents;

export function useMDXComponents(): MDXComponents {
  return components;
}
