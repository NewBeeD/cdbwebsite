import { Link } from "@/components/ui";

/** The promise behind the site, and how the site keeps it. */
export function WhyThisSite() {
  return (
    <section
      aria-labelledby="why-title"
      className="rounded-md border-2 border-hull bg-ground-2 px-4 py-5 sm:px-6"
    >
      <h2 id="why-title" className="text-2xl font-bold">
        Why this website exists
      </h2>
      <p className="mt-2 max-w-[60ch] text-xl font-semibold text-pretty">
        You deserve to see what is promised, what is done, and where every dollar goes.
      </p>
      <ul className="mt-4 max-w-[65ch] list-disc space-y-1.5 pl-5">
        <li>Progress bars are worked out from finished milestones, never typed in.</li>
        <li>Every dollar out is approved by a second person, and nobody approves their own.</li>
        <li>
          No entry is ever deleted or changed. Mistakes are fixed with a new correction entry.
        </li>
        <li>Each month the books are checked against the bank statement.</li>
      </ul>
      <p className="mt-4">
        <Link href="/policies/transparency" prefetch={false} className="min-h-11 items-center">
          Read the transparency promise
        </Link>
      </p>
    </section>
  );
}
