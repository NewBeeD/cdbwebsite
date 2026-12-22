import { EmptyState } from "@/components/ui";
import { SECTIONS, type Section } from "@/lib/auth/roles";

/** Placeholder body for an admin section that a later build step fills in. */
export function ComingSoon({ section, children }: { section: Section; children: React.ReactNode }) {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{SECTIONS[section].label}</h1>
      <p className="text-ink-muted">{SECTIONS[section].description}</p>
      <EmptyState title="Not built yet.">{children}</EmptyState>
    </main>
  );
}
