/**
 * Promises by village (plan section 3, "Promises by village"), exactly as the plan lists
 * them, so people can find their own. Syndicate's items are always shown as Syndicate
 * commitments: Syndicate is part of Dublanc, but its people must be able to see their own.
 *
 * `plan` points at the manifesto plan the promise sits under, for a "Read the plan" link.
 * TODO-CONFIRM: Danphil to check which plan each promise belongs to (left empty where it
 * isn't clear).
 */

import type { PlanSlug } from "./manifesto";
import type { Village } from "./places";

export type VillagePromise = {
  title: string;
  /** Set for promises made to Syndicate (inside Dublanc). */
  syndicate?: true;
  plan: PlanSlug | null;
};

export type VillagePromises = {
  village: Village;
  /** The heading people look for. */
  heading: string;
  promises: readonly VillagePromise[];
};

export const VILLAGE_PROMISES: readonly VillagePromises[] = [
  {
    village: "dublanc",
    heading: "Dublanc (including Syndicate)",
    promises: [
      { title: "Electricity for Syndicate", syndicate: true, plan: "roads-water-and-power" },
      { title: "Roads in Syndicate", syndicate: true, plan: "roads-water-and-power" },
      { title: "Irrigation", plan: "fishing-and-farming" },
      { title: "Agro-processing", plan: "fishing-and-farming" },
      { title: "The skills training centre", plan: null },
      { title: "The Boxing Plant Community Centre", plan: null },
      { title: "The gas station for fishers", plan: "fishing-and-farming" },
      { title: "A steady market for fishers", plan: "fishing-and-farming" },
    ],
  },
  {
    village: "colihaut",
    heading: "Colihaut",
    promises: [
      { title: "Feeder roads", plan: "roads-water-and-power" },
      { title: "The river wall", plan: "roads-water-and-power" },
      { title: "Sea walls and a jetty", plan: "roads-water-and-power" },
      { title: "Rebuilding Colihaut as a fishing community", plan: "fishing-and-farming" },
      { title: "Au-Piton and Awoze irrigation", plan: "fishing-and-farming" },
    ],
  },
  {
    village: "bioche",
    heading: "Bioche",
    promises: [
      { title: "The Paradise Hill back road", plan: "roads-water-and-power" },
      { title: "Farming", plan: "fishing-and-farming" },
      { title: "Reviving the St. Peters Fisheries Cooperative", plan: "fishing-and-farming" },
    ],
  },
];
