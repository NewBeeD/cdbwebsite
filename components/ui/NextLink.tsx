import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * next/link without automatic prefetching, for every public link. Next.js normally fetches
 * each linked page as soon as its link scrolls into view; on prepaid mobile data that is
 * data spent on pages nobody opened (a list of projects fetches every project). Navigation
 * stays in-app; the page's data loads on the tap. Pass `prefetch` to opt a link back in.
 * Import this, never "next/link" directly (eslint checks components/ and app/(site)/).
 */
export default function NextLink({ prefetch = false, ...rest }: ComponentProps<typeof Link>) {
  return <Link prefetch={prefetch} {...rest} />;
}
