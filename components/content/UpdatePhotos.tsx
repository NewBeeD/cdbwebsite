import { photoSources } from "@/lib/photo-src";
import type { PublicPhoto } from "@/lib/public-photos";

/** A news post's (or an event's) public photos: small, lazy, each one a link to the full size. */
export function UpdatePhotos({
  photos,
  fallbackAlt = "Photo from this update",
}: {
  photos: readonly PublicPhoto[];
  /** The alt text for a photo with no caption. */
  fallbackAlt?: string;
}) {
  if (!photos.length) return null;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((p) => (
        <li key={p.id}>
          <figure className="flex flex-col gap-1">
            <a href={`/files/${p.id}`} className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                {...photoSources(p.id)}
                sizes="(min-width: 640px) 33vw, 50vw"
                alt={p.caption ?? fallbackAlt}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full rounded-sm bg-track object-cover"
              />
            </a>
            {p.caption ? (
              <figcaption className="text-sm text-ink-muted">{p.caption}</figcaption>
            ) : null}
          </figure>
        </li>
      ))}
    </ul>
  );
}
