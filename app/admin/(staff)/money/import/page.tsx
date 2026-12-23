import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Breadcrumbs, LINK_CLASSES } from "@/components/ui";
import { canEnterMoney } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/staff";
import { IMPORT_COLUMNS, IMPORT_MAX_ROWS } from "@/lib/money-import";
import { ImportForm } from "../_components/import-form";

export const metadata: Metadata = { title: "Import a spreadsheet" };

export default async function ImportPage() {
  const staff = await requireStaff("money");
  if (!canEnterMoney(staff.roles)) redirect("/admin/money?denied=entry");
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { href: "/admin/money", label: "Money" },
          { href: "/admin/money/import", label: "Import a spreadsheet" },
        ]}
      />
      <header className="flex max-w-[65ch] flex-col gap-2">
        <h1 className="text-3xl font-bold">Import a spreadsheet</h1>
        <p>
          For money kept in a spreadsheet before the website. Each row becomes an entry that waits
          for approval, checked by the same rules as the form. Up to {IMPORT_MAX_ROWS} rows at a
          time. Receipts are added to each entry afterwards.
        </p>
        <p>
          <a href="/admin/money/import/template.csv" download className={LINK_CLASSES}>
            Download the template (CSV)
          </a>
          . In Excel or Google Sheets, save it as &ldquo;CSV UTF-8&rdquo;.
        </p>
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-action">
            What each column means
          </summary>
          <dl className="mt-2 flex flex-col gap-1">
            {IMPORT_COLUMNS.map(([name, , help]) => (
              <div key={name}>
                <dt className="inline font-mono font-semibold">{name}</dt>:{" "}
                <dd className="inline">{help}</dd>
              </div>
            ))}
          </dl>
        </details>
      </header>
      <ImportForm />
    </main>
  );
}
