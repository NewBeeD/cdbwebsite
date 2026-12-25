import type { MDXContent } from "mdx/types";
import type { Village } from "@/lib/places";
import { parseVillageFrontmatter, VILLAGES, type VillageMeta } from "@/lib/villages";
import * as bioche from "./bioche.mdx";
import * as colihaut from "./colihaut.mdx";
import * as dublanc from "./dublanc.mdx";

// One MDX file per village page (/villages/<village>): the welcome words, the needs people
// raised and the local groups. Frontmatter is checked when this module loads, so a mistake
// fails the build.

type VillageModule = { default: MDXContent; frontmatter: unknown };

const FILES: Record<Village, VillageModule> = { colihaut, dublanc, bioche };

export type VillageContent = VillageMeta & { Content: MDXContent };

export const VILLAGE_CONTENT: readonly VillageContent[] = VILLAGES.map((v) => ({
  ...parseVillageFrontmatter(v, FILES[v].frontmatter),
  Content: FILES[v].default,
}));

export function getVillageContent(village: Village): VillageContent {
  return VILLAGE_CONTENT[VILLAGES.indexOf(village)];
}
