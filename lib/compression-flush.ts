import zlib from "node:zlib";

const PATCHED = Symbol.for("cdb.syncFlush");

type FlushFn = (kind?: number | (() => void), callback?: () => void) => void;

/**
 * Next.js compresses pages with the `compression` package, which calls `flush()` after
 * every streamed piece so it reaches the phone at once. Node's `flush()` defaults to
 * Z_FULL_FLUSH, which also throws away the compression dictionary: each piece is then
 * packed as if nothing came before it. A page whose parts arrive one by one (a fresh
 * visit, data not cached yet) cost about 6 KB more on the home page (32 KB, not 25 KB).
 *
 * Z_SYNC_FLUSH sends the bytes just as promptly but keeps the dictionary. This makes it
 * the default for gzip and deflate streams in this server process. A caller that names
 * a flush kind still gets that kind. Brotli is not touched (its flush never resets).
 */
export function keepDictionaryOnFlush(): void {
  for (const Stream of [zlib.Gzip, zlib.Deflate]) {
    const proto = Stream.prototype as unknown as { flush: FlushFn; [PATCHED]?: true };
    if (proto[PATCHED]) continue;
    const original = proto.flush;
    proto.flush = function (this: unknown, kind?: number | (() => void), callback?: () => void) {
      if (typeof kind === "number") return original.call(this, kind, callback);
      return original.call(this, zlib.constants.Z_SYNC_FLUSH, kind ?? callback);
    };
    proto[PATCHED] = true;
  }
}
