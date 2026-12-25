import { Link } from "@/components/ui";

/** The promise behind the site, and how the site keeps it. */
export function WhyThisSite() {
  return (
    <section
      aria-labelledby="why-title"
      className="rounded-md bg-night px-5 py-7 text-on-night sm:px-8 sm:py-9 [&_a]:text-on-night [&_:focus-visible]:outline-on-night"
    >
      <h2 id="why-title" className="display text-3xl">
        Why this website exists
      </h2>
      <p className="mt-3 max-w-[40ch] text-xl font-semibold text-pretty text-night-soft">
        You deserve to see what is promised, what is done, and where every dollar goes.
      </p>
      <ul className="mt-5 max-w-[65ch] list-disc space-y-2 pl-5 marker:text-night-soft">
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
