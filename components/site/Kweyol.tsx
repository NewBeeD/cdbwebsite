import { cx } from "@/lib/cx";
import { KWEYOL_LANG, type KweyolPhrase } from "@/lib/kweyol";

/**
 * A Kwéyòl phrase with its English always beside it, never instead of it.
 * The Kwéyòl is tagged for screen readers; the English carries the meaning.
 */
export function Kweyol({
  phrase,
  className,
  englishClassName,
}: {
  phrase: KweyolPhrase;
  className?: string;
  englishClassName?: string;
}) {
  return (
    <span className={className}>
      <span lang={KWEYOL_LANG}>{phrase.kw}</span>{" "}
      <span className={cx("font-normal", englishClassName)}>{phrase.en}</span>
    </span>
  );
}
