import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type TableColumn<Row> = {
  key: string;
  header: string;
  /** Numbers and money align right and use tabular figures. */
  numeric?: boolean;
  /**
   * Holds a sentence rather than a short value. When rows stack on a phone, it sits
   * left-aligned under its label instead of squeezed to the right of it.
   */
  wide?: boolean;
  render: (row: Row) => ReactNode;
};

type TableProps<Row> = {
  caption: ReactNode;
  /** Hide the caption visually but keep it for screen readers. */
  captionHidden?: boolean;
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  /** An id for each row, so a link can jump to it (e.g. "entry-42"). */
  rowId?: (row: Row) => string;
  /** Shown in place of the table when there are no rows. */
  empty?: ReactNode;
  className?: string;
};

/**
 * A ledger table. When its container is narrower than about 576px
 * (a phone, or big text on a small tablet), each row stacks into a
 * ruled card with the column name beside each value.
 */
export function Table<Row>({
  caption,
  captionHidden = false,
  columns,
  rows,
  rowKey,
  rowId,
  empty,
  className,
}: TableProps<Row>) {
  if (rows.length === 0 && empty) return <>{empty}</>;

  return (
    <div className={cx("stack-table-wrap w-full", className)}>
      {captionHidden ? null : (
        <p className="pb-2 font-semibold" aria-hidden="true">
          {caption}
        </p>
      )}
      <table className="stack-table w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-ink">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx("px-3 py-2 text-sm font-bold", c.numeric && "text-right")}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              id={rowId?.(row)}
              className="scroll-mt-20 border-b border-rule-soft target:bg-ground-2"
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  data-label={c.header}
                  data-wide={c.wide ? "" : undefined}
                  className={cx("px-3 py-2.5 align-top", c.numeric && "text-right tabular-nums")}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
