"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { ExternalIcon, PlayIcon } from "@/components/ui/icons";
import { facebookEmbedUrl } from "@/lib/news";

/**
 * A Facebook video that loads only when tapped (plan, section 8: save data). Until then it
 * is a plain box: nothing comes from Facebook, no cookies, no megabytes. Without JavaScript
 * the "Watch on Facebook" link still works.
 */
export function FacebookVideo({ url, title }: { url: string; title: string }) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <div className="aspect-video w-full max-w-2xl overflow-hidden rounded-md bg-ink">
        <iframe
          src={facebookEmbedUrl(url)}
          title={`Video: ${title}`}
          className="h-full w-full border-0"
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-2xl flex-col items-start gap-3 rounded-md border-2 border-rule-soft bg-ground-2 p-4">
      <p className="font-semibold">There is a video with this update.</p>
      <Button type="button" onClick={() => setPlaying(true)}>
        <PlayIcon size={22} />
        Play the video
      </Button>
      <p className="max-w-[60ch] text-sm text-ink-muted">
        It plays from Facebook and uses more data than this page (a few MB a minute). Nothing loads
        until you press play.
      </p>
      <a
        href={url}
        rel="noopener noreferrer"
        className="link inline-flex min-h-11 items-center gap-1"
      >
        Or watch it on Facebook
        <ExternalIcon size={14} />
        <span className="sr-only"> (opens another site)</span>
      </a>
    </div>
  );
}
