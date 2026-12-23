import type { Metadata } from "next";
import NextLink from "next/link";
import { Banner, ButtonLink, Card, EmptyState, Link, SampleTag, Tag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { formatDateTime } from "@/lib/dates";
import {
  EMERGENCY_KINDS,
  groupByVillage,
  KIND_SECTIONS,
  RELIEF_PROJECT_SLUG,
  statusLabel,
} from "@/lib/emergency";
import { getEmergencyItemsAdmin } from "@/lib/emergency.server";
import { getDb } from "@/lib/db";
import { getSettingsAdmin } from "@/lib/content-admin.server";
import { EMERGENCY_HREF } from "@/lib/site";
import { ActionButton } from "../_components/form-bits";
import { setupReliefProject } from "./actions";
import { StatusForm } from "./item-form";

export const metadata: Metadata = { title: "Emergency page" };

/**
 * What /emergency lists: emergency numbers, shelters, roads, water and supplies, by village.
 * Admin or editor. Statuses change in one step from here; everything else on an item's page.
 */
export default async function EmergencyAdminPage({ searchParams }: PageProps<"/admin/emergency">) {
  await requireStaff("emergency");
  const [items, settings, relief, params] = await Promise.all([
    getEmergencyItemsAdmin(),
    getSettingsAdmin(),
    getDb().project.findUnique({
      where: { slug: RELIEF_PROJECT_SLUG },
      select: { name: true, slug: true },
    }),
    searchParams,
  ]);

  return (
    <main className="flex flex-col gap-8">
      {params.saved ? (
        <Banner variant="success" title="Added. The emergency page shows it now." />
      ) : null}
      {params.relief ? (
        <Banner
          variant="success"
          title="The Relief project is set up. Relief gifts now have their own restricted books."
        />
      ) : null}
      {params.deleted ? (
        <Banner variant="success" title="Deleted from the emergency page." />
      ) : null}
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Emergency page</h1>
        <p className="max-w-[65ch] text-ink-muted">
          Everything listed on the very light{" "}
          <a href={EMERGENCY_HREF} className="font-medium text-action underline">
            emergency page
          </a>{" "}
          (text only, loads on 2G). It is public all year, so keep it ready before storm season.
          Changes show within a minute.
        </p>
        <p className="font-semibold">
          {settings?.emergencyMode
            ? "Emergency mode is ON: the banner shows on every page and Emergency is first in the menu."
            : "Emergency mode is off."}{" "}
          {/* Only the admin has site settings; editors see the state. */}
          <Link href="/admin/settings">Switch it in site settings</Link> (admin).
        </p>
      </header>

      {EMERGENCY_KINDS.map((kind) => {
        const section = KIND_SECTIONS[kind];
        const groups = groupByVillage(items.filter((i) => i.kind === kind));
        return (
          <section
            key={kind}
            id={kind}
            aria-labelledby={`${kind}-heading`}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id={`${kind}-heading`} className="text-2xl font-bold">
                {section.heading}
              </h2>
              <ButtonLink href={`/admin/emergency/new?kind=${kind}`} variant="secondary" size="sm">
                Add {section.one.toLowerCase()}
              </ButtonLink>
            </div>
            {groups.length === 0 ? (
              <EmptyState title={`No ${section.heading.toLowerCase()} yet`}>
                Add the first one before storm season.
              </EmptyState>
            ) : (
              groups.map((g) => (
                <div key={g.village ?? "all"} className="flex flex-col gap-1">
                  <h3 className="text-lg font-bold">{g.heading}</h3>
                  <ul className="flex flex-col divide-y-2 divide-rule-soft">
                    {g.items.map((item) => (
                      <li key={item.id} className="flex flex-col gap-2 py-3">
                        <p className="font-bold">
                          <NextLink
                            href={`/admin/emergency/${item.id}`}
                            className="underline underline-offset-4"
                          >
                            {item.name}
                          </NextLink>{" "}
                          {item.isSample ? <SampleTag /> : null}
                        </p>
                        <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                          {item.kind !== "phone_number" ? (
                            <Tag>{statusLabel(item.kind, item.status)}</Tag>
                          ) : null}
                          {item.phone ? <span>{item.phone}</span> : null}
                          <span>Changed {formatDateTime(item.updatedAt)}</span>
                        </p>
                        {item.kind !== "phone_number" ? (
                          <StatusForm
                            id={item.id}
                            name={item.name}
                            kind={item.kind}
                            status={item.status}
                          />
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>
        );
      })}

      <section aria-labelledby="relief-heading" className="flex flex-col gap-3">
        <h2 id="relief-heading" className="text-2xl font-bold">
          Relief gifts
        </h2>
        <Card>
          {relief ? (
            <div className="flex flex-col gap-2">
              <p>
                <strong>{relief.name}</strong> is set up. Its money is kept in the restricted books,
                and the database refuses any relief entry in other books. Record gifts in{" "}
                <Link href="/admin/money/new">Money</Link> with this project; they need receipts and
                a second person&apos;s approval like every other entry.
              </p>
              <p className="flex flex-wrap gap-x-4">
                <Link href={`/admin/projects/${relief.slug}`}>Edit the project</Link>
                <Link href={`/donate?for=${relief.slug}`}>Its Donate page</Link>
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="max-w-[65ch]">
                Relief donations get their own project, kept in the restricted books, with the same
                receipts, two-person approval and public reporting as everything else. Once it is
                set up, the emergency page links to it, and it shows on the Donate page and in the
                project tracker.
              </p>
              <ActionButton action={setupReliefProject} hidden={{}} variant="primary">
                Set up the Relief project
              </ActionButton>
            </div>
          )}
        </Card>
      </section>
    </main>
  );
}
