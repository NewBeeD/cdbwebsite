import type { Metadata } from "next";
import NextLink from "next/link";
import { Button, EmptyState, SelectField, Tag, TextField } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import {
  AUDIT_PAGE_SIZE,
  AUDIT_TABLES,
  auditChanges,
  auditHref,
  parseAuditFilters,
} from "@/lib/content-admin";
import { getAuditPage, getAuditPeople } from "@/lib/content-admin.server";
import { formatDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Audit log" };

const ACTION_LABELS: Record<string, string> = {
  INSERT: "Added",
  UPDATE: "Changed",
  DELETE: "Deleted",
};

/** Long values (a post's body, a JSON list) are cut short here; the full row is kept. */
function short(value: string | null): string {
  if (value === null) return "(empty)";
  return value.length > 200 ? `${value.slice(0, 200)}…` : value;
}

/**
 * Every change to the data, newest first: who, which table, what changed. Written only by
 * database triggers and append-only, so this page can only read it. Admin only.
 */
export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireStaff("audit");
  const filters = parseAuditFilters(await searchParams);
  const [{ rows, older }, people] = await Promise.all([getAuditPage(filters), getAuditPeople()]);
  const names = new Map(people.map((p) => [p.id, p.displayName]));
  const filtered = Boolean(
    filters.userId || filters.system || filters.table || filters.from || filters.to,
  );

  return (
    <main className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold">Audit log</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          Every change to the data, recorded by the database itself. Nobody can change or delete it,
          the admin included. Times are Dominica time. {AUDIT_PAGE_SIZE} changes a page.
        </p>
      </header>

      {/* A plain GET form: the filters live in the address, so a view can be shared. */}
      <form
        method="get"
        action="/admin/audit"
        className="grid gap-4 rounded-md border-2 border-rule-soft p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <SelectField
          name="user"
          label="Who"
          defaultValue={filters.system ? "system" : (filters.userId ?? "")}
          placeholder="Everyone"
          options={[
            ...people.map((p) => ({
              value: p.id,
              label: p.active ? p.displayName : `${p.displayName} (switched off)`,
            })),
            { value: "system", label: "The system (seed, set-up)" },
          ]}
        />
        <SelectField
          name="table"
          label="What"
          defaultValue={filters.table ?? ""}
          placeholder="Every table"
          options={AUDIT_TABLES.map((t) => ({ value: t, label: t.replace(/_/g, " ") }))}
        />
        <TextField name="from" type="date" label="From" defaultValue={filters.from ?? ""} />
        <TextField name="to" type="date" label="To" defaultValue={filters.to ?? ""} />
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
          <Button type="submit" variant="secondary">
            Show changes
          </Button>
          {filtered ? (
            <NextLink
              href="/admin/audit"
              className="inline-flex min-h-11 items-center font-semibold underline"
            >
              Clear filters
            </NextLink>
          ) : null}
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState title="No changes found">Try a wider date range or another filter.</EmptyState>
      ) : (
        <ol className="flex flex-col divide-y-2 divide-rule-soft" data-testid="audit-rows">
          {rows.map((r) => {
            const changes = auditChanges(r.oldData, r.newData);
            const who = r.actorId
              ? (names.get(r.actorId) ?? `Unknown user ${r.actorId.slice(0, 8)}`)
              : `System (${r.dbRole})`;
            return (
              <li key={String(r.id)} className="flex flex-col gap-1 py-3">
                <p className="flex flex-wrap items-center gap-2">
                  <Tag>{ACTION_LABELS[r.action] ?? r.action}</Tag>
                  <span className="font-bold">{r.tableName.replace(/_/g, " ")}</span>
                  <span className="text-ink-muted">by {who}</span>
                </p>
                <p className="text-sm text-ink-muted">
                  <time dateTime={r.at.toISOString()}>{formatDateTime(r.at)}</time>
                  {r.rowId ? ` · row ${r.rowId}` : ""} · #{String(r.id)}
                </p>
                {changes.length ? (
                  <details>
                    <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-action">
                      {r.action === "UPDATE"
                        ? `What changed (${changes.length})`
                        : `The ${r.action === "INSERT" ? "new" : "deleted"} row`}
                    </summary>
                    <div className="overflow-x-auto">
                      <table className="mt-1 w-full text-sm">
                        <thead>
                          <tr className="text-left">
                            <th scope="col" className="py-1 pe-3">
                              Field
                            </th>
                            {r.action !== "INSERT" ? (
                              <th scope="col" className="py-1 pe-3">
                                Before
                              </th>
                            ) : null}
                            {r.action !== "DELETE" ? (
                              <th scope="col" className="py-1">
                                After
                              </th>
                            ) : null}
                          </tr>
                        </thead>
                        <tbody>
                          {changes.map((c) => (
                            <tr key={c.field} className="border-t border-rule-soft align-top">
                              <th scope="row" className="py-1 pe-3 text-left font-semibold">
                                {c.field}
                              </th>
                              {r.action !== "INSERT" ? (
                                <td className="py-1 pe-3 break-all">{short(c.before)}</td>
                              ) : null}
                              {r.action !== "DELETE" ? (
                                <td className="py-1 break-all">{short(c.after)}</td>
                              ) : null}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <nav aria-label="Audit log pages" className="flex flex-wrap gap-3">
        {filters.before ? (
          <NextLink
            href={auditHref(filters)}
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            Newest changes
          </NextLink>
        ) : null}
        {older ? (
          <NextLink
            href={auditHref(filters, older)}
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            Older changes
          </NextLink>
        ) : null}
      </nav>
    </main>
  );
}
