import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brandColours } from "@/lib/design/tokens";
import { SITE } from "@/lib/site";
import { SHARE_IMAGE_SIZE } from "./size";

export { SHARE_IMAGE_SIZE, SHARE_IMAGE_TYPE } from "./size";

const c = brandColours.campaign;

// Satori reads ttf/otf/woff only (not woff2), so the painted face is kept here as woff too.
// Shipped to the standalone server by outputFileTracingIncludes in next.config.ts.
const paintFont = readFile(
  join(process.cwd(), "lib/og/big-shoulders-display-latin-800-normal.woff"),
);

type ShareImageInput = {
  /** The big painted line, e.g. a project name. Keep it short. */
  title: string;
  /** A smaller line above it, e.g. "Project · Bioche". */
  kicker?: string;
};

/**
 * The link-preview picture for any page: the painted band with the name and slogan,
 * the pinstripe, then the page's own title painted large on hull white.
 * Flat colours and one small font, so it stays a few dozen KB.
 */
export async function renderShareImage({ title, kicker }: ShareImageInput) {
  const font = await paintFont;
  const titleSize = title.length > 40 ? 76 : title.length > 24 ? 96 : 120;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: c.ground,
        color: c.ink,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          background: c.hull,
          color: c["on-hull"],
          padding: "40px 64px 36px",
        }}
      >
        <div
          style={{ fontFamily: "Paint", fontSize: 76, lineHeight: 1, textTransform: "uppercase" }}
        >
          {SITE.name}
        </div>
        <div
          style={{
            fontFamily: "Paint",
            fontSize: 40,
            marginTop: 10,
            color: c.stripe,
            textTransform: "uppercase",
          }}
        >
          {SITE.slogan}
        </div>
      </div>
      {/* The pinstripe: half stripe colour, half hull, as on the site. */}
      <div style={{ display: "flex", height: 12, background: c.stripe }} />
      <div style={{ display: "flex", height: 12, background: c.hull }} />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          flexGrow: 1,
          padding: "0 64px 24px",
        }}
      >
        {kicker ? (
          <div style={{ fontSize: 34, color: c["ink-muted"], marginBottom: 12 }}>{kicker}</div>
        ) : null}
        <div
          style={{
            fontFamily: "Paint",
            fontSize: titleSize,
            lineHeight: 0.95,
            color: c.data,
            textTransform: "uppercase",
          }}
        >
          {title}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          borderTop: `4px solid ${c["rule-soft"]}`,
          padding: "18px 64px",
          fontSize: 28,
          color: c["ink-muted"],
        }}
      >
        <span>{SITE.title}</span>
        <span>Colihaut · Dublanc · Bioche</span>
      </div>
    </div>,
    {
      ...SHARE_IMAGE_SIZE,
      fonts: [{ name: "Paint", data: font, weight: 800, style: "normal" }],
    },
  );
}
