/**
 * Light Kwéyòl touches, always shown with clear English beside them.
 * Kept in one place so a native speaker can check the spelling in one read.
 * TODO-CONFIRM: spelling and usage checked by a Kwéyòl speaker from the constituency.
 */

export type KweyolPhrase = { kw: string; en: string };

export const KWEYOL = {
  greeting: { kw: "Bonjou!", en: "Good day!" },
  thanks: { kw: "Mèsi anpil!", en: "Thank you very much" },
  whatWeAreDoing: { kw: "Sa nou ka fè", en: "What we're doing" },
  together: { kw: "Ansanm, nou pi fò", en: "Together, we're stronger" },
  ourPlan: { kw: "Plan nou", en: "Our plan" },
  everyVillage: { kw: "Chak vilaj", en: "Every village" },
  everyDollar: { kw: "Chak dola", en: "Every dollar" },
  news: { kw: "Nouvèl", en: "News" },
} as const satisfies Record<string, KweyolPhrase>;

/**
 * Language tag for screen readers. Dominican Kwéyòl is Antillean Creole French
 * (ISO 639-3 "acf").
 */
export const KWEYOL_LANG = "acf";
