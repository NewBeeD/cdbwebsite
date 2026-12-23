/**
 * Black boxes drawn over a receipt photo, as sent by the redaction tool. Coordinates are
 * fractions of the image (0 to 1), so they don't depend on the screen it was drawn on.
 * The server burns them into a new copy of the image (lib/receipts.server.ts); nothing the
 * browser draws is trusted as the image itself. Pure and unit-tested.
 */

export type Box = { x: number; y: number; w: number; h: number };
export type PixelBox = { left: number; top: number; width: number; height: number };

export const MAX_BOXES = 60;

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Boxes from the tool's JSON, clipped to the image. Null if it isn't a list of boxes. */
export function parseBoxes(json: string): Box[] | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(data) || data.length > MAX_BOXES) return null;
  const boxes: Box[] = [];
  for (const item of data) {
    if (typeof item !== "object" || item === null) return null;
    const { x, y, w, h } = item as Record<string, unknown>;
    if (![x, y, w, h].every((n) => typeof n === "number" && Number.isFinite(n))) return null;
    const x0 = clamp(x as number);
    const y0 = clamp(y as number);
    const x1 = clamp((x as number) + (w as number));
    const y1 = clamp((y as number) + (h as number));
    if (x1 - x0 <= 0 || y1 - y0 <= 0) continue;
    boxes.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  }
  return boxes;
}

/**
 * The boxes in pixels for an image of this size, grown outwards to whole pixels (and by a
 * small margin), so a box never ends up a pixel short of what it was drawn to cover.
 */
export function toPixelBoxes(boxes: readonly Box[], width: number, height: number): PixelBox[] {
  const margin = Math.max(1, Math.round(Math.min(width, height) * 0.002));
  return boxes.map((b) => {
    const left = Math.max(0, Math.floor(b.x * width) - margin);
    const top = Math.max(0, Math.floor(b.y * height) - margin);
    const right = Math.min(width, Math.ceil((b.x + b.w) * width) + margin);
    const bottom = Math.min(height, Math.ceil((b.y + b.h) * height) + margin);
    return { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
  });
}
