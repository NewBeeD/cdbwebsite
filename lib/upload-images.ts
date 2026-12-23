import sharp, { type Metadata } from "sharp";
import { toPixelBoxes, type Box } from "./redaction";

/**
 * Every uploaded photo goes through here before it is stored. The image is decoded and
 * written out again as a fresh JPEG: EXIF, GPS location, camera details and any other
 * metadata are left behind (sharp copies none unless asked), and the picture is turned
 * upright first so nothing depends on the orientation tag. Server only (sharp is native).
 */

/** Phone photos and screenshots. (HEIC from older iPhones: the browser converts on upload.) */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic"];
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
/** Longest side kept: enough to read a receipt, small enough for weak data. */
export const MAX_SIDE = 2000;

export type CleanImage = { data: Buffer; width: number; height: number; mimeType: "image/jpeg" };

export class UploadProblem extends Error {}

export async function cleanImage(input: Buffer): Promise<CleanImage> {
  if (input.length === 0) throw new UploadProblem("The file is empty.");
  if (input.length > MAX_UPLOAD_BYTES) throw new UploadProblem("The photo is over 10 MB.");
  let meta: Metadata;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new UploadProblem("That file isn't a photo we can read. Use a JPEG or PNG.");
  }
  if (!meta.format || !["jpeg", "png", "webp", "avif", "heif", "tiff"].includes(meta.format)) {
    throw new UploadProblem("That file isn't a photo we can read. Use a JPEG or PNG.");
  }
  const { data, info } = await sharp(input, { failOn: "error" })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, mimeType: "image/jpeg" };
}

/** A new JPEG with solid black boxes burned in. The input is a cleaned image. */
export async function burnBoxes(input: Buffer, boxes: readonly Box[]): Promise<CleanImage> {
  const meta = await sharp(input).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (!width || !height) throw new UploadProblem("The original photo couldn't be read.");
  const overlays = toPixelBoxes(boxes, width, height).map((b) => ({
    input: {
      create: { width: b.width, height: b.height, channels: 3 as const, background: "#000000" },
    },
    left: b.left,
    top: b.top,
  }));
  const { data, info } = await sharp(input)
    .composite(overlays)
    .jpeg({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, mimeType: "image/jpeg" };
}

/** A bank statement: a PDF kept as it is (private, never public), or a photo, cleaned. */
export async function cleanStatement(
  input: Buffer,
): Promise<{ data: Buffer; mimeType: "application/pdf" | "image/jpeg"; ext: "pdf" | "jpg" }> {
  if (input.length > MAX_UPLOAD_BYTES) throw new UploadProblem("The file is over 10 MB.");
  if (input.subarray(0, 5).toString("latin1") === "%PDF-") {
    return { data: input, mimeType: "application/pdf", ext: "pdf" };
  }
  const image = await cleanImage(input);
  return { data: image.data, mimeType: image.mimeType, ext: "jpg" };
}
