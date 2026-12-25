import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brandColours } from "@/lib/design/tokens";
import { SITE } from "@/lib/site";
import { SHARE_IMAGE_SIZE } from "./size";

export { SHARE_IMAGE_SIZE, SHARE_IMAGE_TYPE } from "./size";

const c = brandColours.campaign;

// Satori reads ttf/otf/woff only (not woff2), so the display face is kept here as woff too.
// Shipped to the standalone server by outputFileTracingIncludes in next.config.ts.
const displayFont = readFile(join(process.cwd(), "lib/og/schibsted-grotesk-800.woff"));

type ShareImageInput = {
  /** The big line, e.g. a project name. Keep it short. */
  title: string;
  /** A smaller line above it, e.g. "Project · Bioche". */
  kicker?: string;
};

/**
 * The link-preview picture for any page: a night-blue bar with the name and slogan, then
 * the page's own title large on white, and the villages along the foot.
 * Flat colours and one small font, so it stays a few dozen KB.
 */
export async function renderShareImage({ title, kicker }: ShareImageInput) {
  const font = await displayFont;
  const titleSize = title.length > 40 ? 72 : title.length > 24 ? 92 : 112;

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
          justifyContent: "space-between",
          alignItems: "baseline",
          background: c.night,
          color: c["on-night"],
          padding: "36px 64px",
        }}
      >
        <div style={{ fontFamily: "Display", fontSize: 60, lineHeight: 1, letterSpacing: -1.5 }}>
          {SITE.name}
        </div>
        <div style={{ fontSize: 32, color: c["night-soft"] }}>{SITE.slogan}</div>
      </div>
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
          <div style={{ fontSize: 34, color: c["ink-muted"], marginBottom: 16 }}>{kicker}</div>
        ) : null}
        <div
          style={{
            fontFamily: "Display",
            fontSize: titleSize,
            lineHeight: 1,
            letterSpacing: -2.5,
            color: c.data,
          }}
        >
          {title}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          background: c["ground-2"],
          padding: "20px 64px",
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
      fonts: [{ name: "Display", data: font, weight: 800, style: "normal" }],
    },
  );
}
