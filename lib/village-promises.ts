/**
 * "Our four communities", from the Draft Manifesto (25 Nov 2026): what will be done in
 * Colihaut, Dublanc, Syndicate and Bioche, in the manifesto's own words and order.
 * Syndicate is part of Dublanc on the site's map, so it sits in Dublanc's section, but
 * its promises are always shown as Syndicate commitments so its people find their own.
 *
 * `plan` points at the manifesto plan the promise comes from, for a "Read the plan" link
 * (null where no plan covers it).
 */

import type { PlanSlug } from "./manifesto";
import type { Village } from "./places";

export type VillagePromise = {
  /** The promise, as the manifesto words it. */
  title: string;
  /** More words, where the manifesto gives them. */
  detail?: string;
  plan: PlanSlug | null;
};

export type PromiseGroup = {
  /** "What we will do in Dublanc", etc. */
  heading: string;
  /** Set for Syndicate's group: every promise in it is a Syndicate commitment. */
  syndicate?: true;
  promises: readonly VillagePromise[];
};

export type VillagePromises = {
  village: Village;
  heading: string;
  /** The manifesto's one line about the community. */
  tagline: string;
  groups: readonly PromiseGroup[];
  /** Left open in the manifesto, shown as a To do. */
  toConfirm?: string;
};

export const VILLAGE_PROMISES: readonly VillagePromises[] = [
  {
    village: "colihaut",
    heading: "Colihaut",
    tagline: "A proud fishing village with beauty in its hills and strength in its people.",
    groups: [
      {
        heading: "What we will do here",
        promises: [
          {
            title: "Complete the river wall, and push for sea walls for homes at risk",
            plan: "roads-water-and-power",
          },
          { title: "A hurricane shelter for Colihaut", plan: "roads-water-and-power" },
          { title: "Fix the farm feeder roads", plan: "roads-water-and-power" },
          {
            title: "Fence the primary school and develop the playing field",
            plan: "youth-and-sport",
          },
          {
            title: "Build a real fishing sector, with steady online markets",
            plan: "fishing-and-farming",
          },
          { title: "Develop and promote Kachibona Lake", plan: "tourism" },
          {
            title: "A written partnership with the quarries, with local jobs first",
            plan: "quarry-partnership",
          },
        ],
      },
    ],
  },
  {
    village: "dublanc",
    heading: "Dublanc and Syndicate",
    tagline:
      "A village of fishers and sportsmen by the sea, and a growing farming community in the hills above it.",
    groups: [
      {
        heading: "What we will do in Dublanc",
        promises: [
          {
            title: "A jetty for Dublanc (long-term goal), and support for the fish landing site",
            plan: "fishing-and-farming",
          },
          {
            title: "Steady markets and FADs through the fisheries cooperatives",
            plan: "fishing-and-farming",
          },
          {
            title: "Support for the football club, sport and inter-village competitions",
            plan: "youth-and-sport",
          },
          { title: "The community bakery, creating local jobs", plan: "fishing-and-farming" },
          { title: "Skills training and scholarships for our youth", plan: "youth-and-sport" },
          {
            title: "Rebuild the Dublanc community centre",
            detail:
              "The old boxing plant was turned into our community centre, but it was damaged and never repaired. We will push to rebuild it, so Dublanc once again has a proper place for meetings, events, training and community life.",
            plan: null,
          },
        ],
      },
      {
        heading: "What we will do in Syndicate",
        syndicate: true,
        promises: [
          {
            title: "Electricity for Syndicate",
            detail:
              "Giving farmers the option to expand into agro-processing at small, medium or large scale.",
            plan: "roads-water-and-power",
          },
          {
            title: "Better roads for Syndicate",
            detail: "And a steady water supply so farmers don't lose crops in the dry season.",
            plan: "roads-water-and-power",
          },
          {
            title: "Support for farmers: inputs, tools, training and markets",
            plan: "fishing-and-farming",
          },
          { title: "Online selling for Syndicate's produce", plan: "fishing-and-farming" },
        ],
      },
    ],
    toConfirm: "Any other local needs in Dublanc, such as roads or buildings.",
  },
  {
    village: "bioche",
    heading: "Bioche",
    tagline: "Small in size, big in heart. The village where I was raised.",
    groups: [
      {
        heading: "What we will do here",
        promises: [
          {
            title: "Complete the basketball court and develop more recreational spaces",
            plan: "youth-and-sport",
          },
          { title: "Support for fishers and the fish landing site", plan: "fishing-and-farming" },
          { title: "Skills training, scholarships and jobs for youth", plan: "youth-and-sport" },
          { title: "Home visits and care for our elders", plan: "care-for-elders" },
        ],
      },
    ],
    toConfirm: "Any other local needs, such as roads or buildings.",
  },
];
