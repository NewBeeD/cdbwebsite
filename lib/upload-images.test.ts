import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { parseBoxes, toPixelBoxes } from "./redaction";
import { burnBoxes, cleanImage, cleanStatement, UploadProblem } from "./upload-images";

/** A white test photo carrying EXIF with a GPS position and a camera name. */
async function photoWithLocation(width = 400, height = 200): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .withExif({
      IFD0: { Make: "SAMPLE Camera", Orientation: "1" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "15/1 30/1 0/1" },
    })
    .jpeg()
    .toBuffer();
}

describe("cleanImage", () => {
  it("drops EXIF, GPS and every other metadata block", async () => {
    const input = await photoWithLocation();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const out = await cleanImage(input);
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.exif).toBeUndefined();
    expect(meta.icc).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect(out.data.includes(Buffer.from("SAMPLE Camera"))).toBe(false);
  });

  it("shrinks big photos for weak data and refuses non-images", async () => {
    const big = await sharp({
      create: { width: 4000, height: 1000, channels: 3, background: "#fff" },
    })
      .png()
      .toBuffer();
    expect(await cleanImage(big)).toMatchObject({ width: 2000, height: 500 });
    await expect(cleanImage(Buffer.from("not a photo"))).rejects.toBeInstanceOf(UploadProblem);
  });
});

describe("redaction", () => {
  it("burns solid black boxes into a new copy", async () => {
    const clean = await cleanImage(await photoWithLocation());
    const boxes = parseBoxes(JSON.stringify([{ x: 0.25, y: 0.25, w: 0.5, h: 0.5 }]))!;
    const out = await burnBoxes(clean.data, boxes);
    const { data, info } = await sharp(out.data).raw().toBuffer({ resolveWithObject: true });
    const at = (x: number, y: number) => data[(y * info.width + x) * info.channels];
    expect(at(200, 100)).toBeLessThan(20); // middle: covered
    expect(at(10, 10)).toBeGreaterThan(235); // corner: untouched
    expect((await sharp(out.data).metadata()).exif).toBeUndefined();
  });

  it("clips boxes to the image and refuses anything that isn't a list of boxes", () => {
    expect(parseBoxes(JSON.stringify([{ x: -0.5, y: 0.9, w: 1, h: 0.5 }]))).toEqual([
      { x: 0, y: 0.9, w: 0.5, h: expect.closeTo(0.1, 6) },
    ]);
    expect(parseBoxes(JSON.stringify([{ x: 2, y: 2, w: 1, h: 1 }]))).toEqual([]);
    expect(parseBoxes("nope")).toBeNull();
    expect(parseBoxes(JSON.stringify([{ x: "1" }]))).toBeNull();
    expect(parseBoxes(JSON.stringify(Array(61).fill({ x: 0, y: 0, w: 1, h: 1 })))).toBeNull();
  });

  it("rounds boxes outwards so nothing is left a pixel short", () => {
    const [b] = toPixelBoxes([{ x: 0.101, y: 0.101, w: 0.2, h: 0.2 }], 1000, 1000);
    expect(b.left).toBeLessThanOrEqual(101);
    expect(b.left + b.width).toBeGreaterThanOrEqual(301);
  });
});

describe("cleanStatement", () => {
  it("keeps a PDF as it is and cleans a photo", async () => {
    const pdf = Buffer.from("%PDF-1.4 SAMPLE");
    expect(await cleanStatement(pdf)).toMatchObject({ mimeType: "application/pdf", ext: "pdf" });
    const photo = await cleanStatement(await photoWithLocation());
    expect(photo.mimeType).toBe("image/jpeg");
  });
});
