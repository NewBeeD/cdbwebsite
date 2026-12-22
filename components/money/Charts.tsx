import type { ReactNode } from "react";
import { Table } from "@/components/ui";
import { cx } from "@/lib/cx";
import { formatMonth, type MonthTotals, type Share } from "@/lib/every-dollar";
import { formatEcCents } from "@/lib/money";

// Every Dollar's charts, drawn as plain HTML on the server: no script, light on weak data,
// and readable at 320px. Each bar carries its own value as text at its tip (one number), so
// nothing depends on hovering or on colour; every chart also opens as a table.
// Colours: --color-money-in / --color-money-out (validated as a pair for colour blindness).

/** Room kept at the end of each track for the value label. */
const LABEL_ROOM = "7rem";

function Bar({
  fraction,
  className,
  label,
}: {
  /** 0..1 of the longest bar in the chart. */
  fraction: number;
  className: string;
  label: string;
}) {
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <div className="flex min-h-5 items-center gap-2">
      <span
        aria-hidden="true"
        className={cx("h-3.5 shrink-0 rounded-r-[4px]", className)}
        style={{
          width: f > 0 ? `max(3px, calc((100% - ${LABEL_ROOM}) * ${f.toFixed(4)}))` : 0,
        }}
      />
      <span className="text-sm whitespace-nowrap tabular-nums">{label}</span>
    </div>
  );
}

function Key({ className, children }: { className: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span aria-hidden="true" className={cx("inline-block size-3.5 rounded-sm", className)} />
      {children}
    </span>
  );
}

/** Money in and out for each month, newest at the bottom, with a table view. */
export function MonthChart({ months, title }: { months: readonly MonthTotals[]; title: string }) {
  const shown = months.slice(-12);
  const max = Math.max(1, ...shown.flatMap((m) => [m.inCents, m.outCents]));
  return (
    <figure className="rounded-md border-2 border-rule-soft bg-ground p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <span className="font-semibold">{title}</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <Key className="bg-money-in">Money in</Key>
          <Key className="bg-money-out">Money out (fees included)</Key>
        </span>
      </figcaption>
      {months.length > shown.length ? (
        <p className="mt-1 text-sm text-ink-muted">The last 12 months. The table has them all.</p>
      ) : null}
      <ul className="mt-4 space-y-3">
        {shown.map((m) => (
          <li key={m.month} className="grid grid-cols-[4.75rem_1fr] items-center gap-x-3">
            <span className="text-sm font-semibold">{formatMonth(m.month, true)}</span>
            <div className="min-w-0 space-y-0.5">
              <Bar
                fraction={m.inCents / max}
                className="bg-money-in"
                label={`in ${formatEcCents(m.inCents, { whole: true })}`}
              />
              <Bar
                fraction={m.outCents / max}
                className="bg-money-out"
                label={`out ${formatEcCents(m.outCents, { whole: true })}`}
              />
            </div>
          </li>
        ))}
      </ul>
      <TableView>
        <Table
          caption={`${title}, as a table`}
          captionHidden
          rowKey={(m) => m.month}
          rows={[...months].reverse()}
          columns={[
            { key: "month", header: "Month", render: (m) => formatMonth(m.month) },
            {
              key: "in",
              header: "Money in",
              numeric: true,
              render: (m) => formatEcCents(m.inCents),
            },
            {
              key: "out",
              header: "Money out",
              numeric: true,
              render: (m) => formatEcCents(m.outCents),
            },
            {
              key: "net",
              header: "In minus out",
              numeric: true,
              render: (m) => formatEcCents(m.inCents - m.outCents),
            },
          ]}
        />
      </TableView>
    </figure>
  );
}

/** One whole split into parts (spending by project or by type), biggest first. */
export function ShareChart({
  title,
  shares,
  totalCents,
  nameHeader,
}: {
  title: string;
  shares: readonly Share[];
  totalCents: number;
  nameHeader: string;
}) {
  const max = Math.max(1, ...shares.map((s) => s.cents));
  const pct = (cents: number) =>
    totalCents > 0 ? `${Math.round((cents / totalCents) * 100)}%` : "–";
  return (
    <figure className="rounded-md border-2 border-rule-soft bg-ground p-4">
      <figcaption className="font-semibold">{title}</figcaption>
      <ul className="mt-3 space-y-3">
        {shares.map((s) => (
          <li key={s.key}>
            <p className="text-sm break-words">
              {s.label} <span className="text-ink-muted">({pct(s.cents)})</span>
            </p>
            <Bar
              fraction={s.cents / max}
              className="bg-money-out"
              label={formatEcCents(s.cents, { whole: true })}
            />
          </li>
        ))}
      </ul>
      <TableView>
        <Table
          caption={`${title}, as a table`}
          captionHidden
          rowKey={(s) => s.key || "none"}
          rows={shares}
          columns={[
            { key: "name", header: nameHeader, render: (s) => s.label },
            {
              key: "amount",
              header: "Spent",
              numeric: true,
              render: (s) => formatEcCents(s.cents),
            },
            { key: "share", header: "Share", numeric: true, render: (s) => pct(s.cents) },
          ]}
        />
      </TableView>
    </figure>
  );
}

function TableView({ children }: { children: ReactNode }) {
  return (
    <details className="mt-4 border-t-2 border-rule-soft pt-2">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-action">
        See these numbers as a table
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}
