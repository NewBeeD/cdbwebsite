/**
 * Plain-English names for the database's enums: villages and project statuses.
 * Dublanc always includes Syndicate; a project's `place` names the exact spot.
 */

import type { ProjectStatus } from "@/lib/design/status";

export type Village = "colihaut" | "dublanc" | "bioche";

export const VILLAGE_LABELS: Record<Village, string> = {
  colihaut: "Colihaut",
  dublanc: "Dublanc",
  bioche: "Bioche",
};

/**
 * Where a project or event is, in words: "Bioche", "Dublanc (Syndicate)",
 * "Colihaut and Bioche". A place inside one village sits in brackets after it.
 */
export function placeLabel(villages: readonly Village[], place?: string | null): string {
  const names = villages.map((v) => VILLAGE_LABELS[v]);
  const list =
    names.length === 0
      ? ""
      : names.length === 1
        ? names[0]
        : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  const spot = place?.trim();
  if (!spot) return list || "All three villages";
  if (!list) return spot;
  return names.length === 1 && spot.toLowerCase() !== list.toLowerCase()
    ? `${list} (${spot})`
    : `${list}: ${spot}`;
}

export type DbProjectStatus =
  "idea" | "planning" | "seeking_funds" | "in_progress" | "completed" | "on_hold" | "advocating";

/** The database writes statuses with underscores; the design system uses hyphens. */
export function toDesignStatus(status: DbProjectStatus): ProjectStatus {
  return status.replace("_", "-") as ProjectStatus;
}
