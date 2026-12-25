import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { keepDictionaryOnFlush } from "./compression-flush";

/** Gzips the pieces with a flush after each one, as Next.js does when it streams a page. */
async function streamed(pieces: string[]): Promise<{ bytes: number; text: string }> {
  const gzip = zlib.createGzip();
  const out: Buffer[] = [];
  gzip.on("data", (d: Buffer) => out.push(d));
  for (const piece of pieces) {
    gzip.write(piece);
    await new Promise<void>((done) => gzip.flush(() => done()));
  }
  await new Promise<void>((done) => {
    gzip.on("end", done);
    gzip.end();
  });
  const all = Buffer.concat(out);
  return { bytes: all.length, text: zlib.gunzipSync(all).toString() };
}

// The same markup again and again, like a page's repeated class names.
const card = (i: number) =>
  `<li class="rounded-md border border-rule-soft p-4 bg-ground flex flex-col gap-3">Project ${i}</li>`;
const pieces = Array.from({ length: 12 }, (_, i) => Array.from({ length: 4 }, () => card(i)).join(""));

describe("keepDictionaryOnFlush", () => {
  it("keeps what was sent before, so later pieces compress against it", async () => {
    const before = await streamed(pieces);
    keepDictionaryOnFlush();
    keepDictionaryOnFlush(); // twice is harmless
    const after = await streamed(pieces);
    expect(after.text).toBe(pieces.join(""));
    expect(after.bytes).toBeLessThan(before.bytes * 0.7);
  });

  it("still sends each piece at once: the bytes so far decode to everything written", async () => {
    keepDictionaryOnFlush();
    const gzip = zlib.createGzip();
    const out: Buffer[] = [];
    gzip.on("data", (d: Buffer) => out.push(d));
    gzip.write("first piece");
    await new Promise<void>((done) => gzip.flush(() => done()));
    const sofar = zlib.gunzipSync(Buffer.concat(out), { finishFlush: zlib.constants.Z_SYNC_FLUSH });
    expect(sofar.toString()).toBe("first piece");
    gzip.end();
  });

  it("leaves a named flush kind alone", async () => {
    keepDictionaryOnFlush();
    const gzip = zlib.createGzip();
    await new Promise<void>((done) => gzip.flush(zlib.constants.Z_FULL_FLUSH, () => done()));
    gzip.end();
  });
});
