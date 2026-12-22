/**
 * Cache tag for the public data pages read (projects, milestones, approved money, events,
 * published updates). Every admin change to that data must call
 * `revalidateTag(PUBLIC_DATA_TAG)` (and `revalidateTag(LAST_UPDATED_TAG)`), so visitors
 * see it at once instead of after the cache's minute.
 */
export const PUBLIC_DATA_TAG = "public-data";
