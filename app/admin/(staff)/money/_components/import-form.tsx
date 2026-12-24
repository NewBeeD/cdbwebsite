"use client";

import NextLink from "next/link";
import { useActionState } from "react";
import { Banner, Button } from "@/components/ui";
import { CompletedIcon } from "@/components/ui/icons";
import { formatEcCents } from "@/lib/money";
import { importSpreadsheet, previewSpreadsheet, type ImportState } from "../actions";

/** Upload, look at every row, then import. Nothing is saved until the second button. */
export function ImportForm() {
  const [preview, previewAction, previewing] = useActionState<ImportState, FormData>(
    previewSpreadsheet,
    {},
  );
  const [done, importAction, importing] = useActionState<ImportState, FormData>(
    importSpreadsheet,
    {},
  );

  if (done.imported) {
    const n = done.imported;
    return (
      <Banner
        variant="success"
        title={`${n.length} entries imported. Each one waits for approval.`}
      >
        Entries #{n[0]} to #{n[n.length - 1]}.{" "}
        <NextLink href="/admin/money">Back to Money</NextLink>
      </Banner>
    );
  }

  const shown = done.preview ? done : preview;
  const result = shown.preview;

  return (
    <div className="flex flex-col gap-6">
      <form action={previewAction} className="flex flex-col gap-4">
        {preview.error ? <Banner variant="error" title={preview.error} /> : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="spreadsheet" className="font-semibold">
            CSV file
          </label>
          <input
            id="spreadsheet"
            name="spreadsheet"
            type="file"
            accept=".csv,text/csv"
            required
            className="min-h-12 py-2"
          />
        </div>
        <Button type="submit" variant="secondary" loading={previewing} className="self-start">
          Check the file
        </Button>
      </form>

      {result && !result.ok ? <Banner variant="error" title={result.problem} /> : null}

      {result && result.ok ? (
        <section aria-labelledby="preview-heading" className="flex flex-col gap-4">
          <h2 id="preview-heading" className="text-2xl font-bold">
            {shown.fileName ? `${shown.fileName}: ` : ""}
            {result.valid} ready, {result.invalid} to fix
          </h2>
          {done.error ? <Banner variant="error" title={done.error} /> : null}
          <ol className="flex flex-col gap-2">
            {result.rows.map((r) => (
              <li key={r.line} className="border-b border-rule-soft pb-2">
                <span className="font-semibold">Line {r.line}: </span>
                {r.result.ok ? (
                  <>
                    <CompletedIcon size={16} className="mr-1 inline-block align-[-0.15em]" />
                    {r.result.value.direction === "in" ? "In" : "Out"}, {r.result.value.occurredOn},{" "}
                    {formatEcCents(r.result.value.amountCents)}, {r.result.value.description}
                    {r.donorName ? ` (donor: ${r.donorName})` : ""}
                  </>
                ) : (
                  <>
                    <span aria-hidden="true">✗ </span>
                    <span className="font-semibold">Needs fixing:</span> {r.result.errors.join(" ")}
                  </>
                )}
              </li>
            ))}
          </ol>
          {result.invalid === 0 ? (
            <form action={importAction}>
              <input type="hidden" name="csv" value={shown.csv ?? ""} />
              <Button type="submit" loading={importing}>
                Import {result.valid} entries as waiting for approval
              </Button>
            </form>
          ) : (
            <p className="font-semibold">
              Fix the rows marked ✗ in your spreadsheet, then check the file again.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}
