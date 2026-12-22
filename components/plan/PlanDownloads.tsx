import { DownloadIcon } from "@/components/ui/icons";
import { MANIFESTO_DOWNLOADS } from "@/lib/site";

/**
 * The manifesto and the brochure as PDFs, for printing and passing on by WhatsApp.
 * Plain links to files in public/docs (no JavaScript needed).
 */
export function PlanDownloads({ className }: { className?: string }) {
  return (
    <section aria-labelledby="downloads-title" className={className}>
      <h2 id="downloads-title" className="text-xl font-bold">
        Download and print
      </h2>
      <ul className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
        {MANIFESTO_DOWNLOADS.map((d) => (
          <li key={d.href}>
            <a
              href={d.href}
              download
              className="inline-flex min-h-11 items-center gap-2 font-medium text-action underline decoration-[1.5px] underline-offset-[0.2em] hover:text-action-hover hover:decoration-[3px]"
            >
              <DownloadIcon size={20} className="shrink-0" />
              <span>
                {d.label} <span className="text-ink-muted">({d.note})</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
