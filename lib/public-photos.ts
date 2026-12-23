/**
 * Which photos the public may see: public, and either no people in them or a photo consent
 * in force today (checked on every read, so a withdrawn consent takes the photo down).
 * The same rule as /files/<id> (lib/files.server.ts) and the project page.
 */
export function publicPhotoWhere(now: Date = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Dominica" }).format(now);
  const today = new Date(`${day}T00:00:00Z`);
  return {
    kind: "photo" as const,
    isPublic: true,
    OR: [
      { showsPeople: false },
      {
        photoConsent: {
          purpose: "photo" as const,
          givenOn: { lte: today },
          OR: [{ withdrawnOn: null }, { withdrawnOn: { gt: today } }],
        },
      },
    ],
  };
}

export type PublicPhoto = { id: string; caption: string | null };
