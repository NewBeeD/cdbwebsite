/**
 * Public photos come in lighter WebP copies at these widths (made on upload by
 * photoVariants() in lib/upload-images.ts), served by /files/<id>?w=<width>.
 * The plain /files/<id> link stays the full-size original.
 */
export const PHOTO_WIDTHS = [480, 960] as const;
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number];

/** "480" -> 480; anything that isn't one of PHOTO_WIDTHS -> null. */
export function photoWidthFrom(value: string | null): PhotoWidth | null {
  return PHOTO_WIDTHS.find((w) => String(w) === value) ?? null;
}

/** src + srcSet for a public photo's <img>: the phone picks the copy that fits. */
export function photoSources(id: string): { src: string; srcSet: string } {
  const at = (w: PhotoWidth) => `/files/${id}?w=${w}`;
  return {
    src: at(PHOTO_WIDTHS[0]),
    srcSet: PHOTO_WIDTHS.map((w) => `${at(w)} ${w}w`).join(", "),
  };
}
