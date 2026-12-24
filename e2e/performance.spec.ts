import { expect, test, type CDPSession, type Page } from "@playwright/test";

// Prompt 5.2: the site as people in the villages meet it. A mid-range Android phone (the
// `perf` project: 360x740, 4x slower CPU) on a slow 3G line, opening each page for the
// first time with nothing cached. Measures what crosses the wire and when content shows.
// Runs alone, after every other spec, so the timings aren't shared with other tests.
// On its own: `npx playwright test --project=perf --no-deps` (PERF_LIST=1 lists every file).
// Figures are attached to each test's report as "measure".

/** Chrome DevTools' "Slow 3G": 2 s round trips, about 400 kbit/s each way. */
const SLOW_3G = {
  offline: false,
  latency: 2000,
  downloadThroughput: (500 * 1000 * 0.8) / 8,
  uploadThroughput: (500 * 1000 * 0.8) / 8,
};
/** A mid-range Android phone runs scripts roughly four times slower than a laptop. */
const CPU_SLOWDOWN = 4;

const KB = 1024;
/** Home, first view: under 200 KB transferred (lazy-loaded images not counted). */
const HOME_BUDGET = 200 * KB;
/**
 * The other pages: a guard against growth, not a target. They share Home's frame and
 * scripts (about 145 KB of Next.js and React), so their weight is mostly their HTML.
 */
const PAGE_BUDGET = 215 * KB;

const PAGES = [
  { name: "Home", path: "/", budget: HOME_BUDGET },
  { name: "Projects", path: "/projects", budget: PAGE_BUDGET },
  { name: "Project page", path: "/projects/sample-e2e-court", budget: PAGE_BUDGET },
  { name: "Every Dollar", path: "/every-dollar", budget: PAGE_BUDGET },
] as const;

type Measure = {
  page: string;
  path: string;
  /** Everything that crossed the wire except lazy-loaded images: what the budget counts. */
  transferredKB: number;
  /** Lazy-loaded photos, reported but not counted (the target leaves them out). */
  lazyImagesKB: number;
  byType: Record<string, number>;
  requests: number;
  fcpMs: number | null;
  lcpMs: number | null;
  loadMs: number;
  images: { url: string; kb: number; mime: string; lazy: boolean }[];
};

for (const p of PAGES) {
  test(`${p.name} stays light on slow 3G`, async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const m = await measure(page, p.name, p.path);
    await testInfo.attach("measure", {
      body: JSON.stringify(m, null, 2),
      contentType: "application/json",
    });
    console.log(
      `${p.name.padEnd(13)} ${String(m.transferredKB).padStart(6)} KB  (+${m.lazyImagesKB} KB lazy images)  ${String(m.requests).padStart(3)} req  ` +
        `FCP ${m.fcpMs ?? "-"} ms  LCP ${m.lcpMs ?? "-"} ms  load ${m.loadMs} ms  ` +
        Object.entries(m.byType)
          .map(([k, v]) => `${k} ${v} KB`)
          .join(", "),
    );
    expect(m.transferredKB * KB, `${p.name} weighs ${m.transferredKB} KB`).toBeLessThan(p.budget);
    // Every picture that loads is AVIF or WebP (or a drawing), never a full-size JPEG/PNG,
    // and a photo is always one of its sized copies (/files/<id>?w=...).
    for (const img of m.images) {
      expect(img.mime, `${img.url} is ${img.mime}`).toMatch(/^image\/(avif|webp|svg\+xml|x-icon)/);
      if (img.url.includes("/files/")) expect(img.url).toMatch(/\?w=\d+$/);
    }
  });
}

async function measure(page: Page, name: string, path: string): Promise<Measure> {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", SLOW_3G);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });

  const requests = new Map<string, { url: string; type: string; mime: string }>();
  const bytes = new Map<string, number>();
  // The address the page asked for (a photo's /files/<id>?w= link), before any redirect.
  const asked = new Map<string, string>();
  cdp.on("Network.requestWillBeSent", (e) => {
    if (!asked.has(e.requestId)) asked.set(e.requestId, e.request.url);
  });
  cdp.on("Network.responseReceived", (e) => {
    requests.set(e.requestId, { url: e.response.url, type: e.type, mime: e.response.mimeType });
  });
  cdp.on("Network.loadingFinished", (e) => bytes.set(e.requestId, e.encodedDataLength));

  // Paint timings, recorded from the very start of the page.
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp?: number };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.__lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });

  const started = Date.now();
  await page.goto(path, { waitUntil: "load", timeout: 150_000 });
  const loadMs = Date.now() - started;
  // Streamed sections and the scripts after them: wait until the line goes quiet.
  await page.waitForLoadState("networkidle", { timeout: 150_000 });

  const paint = await page.evaluate(() => {
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null;
    const lcp = (window as unknown as { __lcp?: number }).__lcp ?? null;
    const lazy = [...document.images].filter((i) => i.loading === "lazy").map((i) => i.currentSrc);
    return { fcp, lcp, lazy };
  });
  const lazySrcs = new Set(paint.lazy);
  await cdp.detach();

  let total = 0;
  let lazyTotal = 0;
  const byType: Record<string, number> = {};
  const images: Measure["images"] = [];
  for (const [id, size] of bytes) {
    const r = requests.get(id);
    if (!r) continue;
    const type = r.type.toLowerCase();
    const url = asked.get(id) ?? r.url;
    const lazy = type === "image" && lazySrcs.has(url);
    if (lazy) lazyTotal += size;
    else {
      total += size;
      byType[type] = (byType[type] ?? 0) + size;
    }
    if (process.env.PERF_LIST) console.log(`   ${round(size)} KB ${url}${lazy ? " (lazy)" : ""}`);
    if (type === "image") images.push({ url, kb: round(size), mime: r.mime, lazy });
  }
  return {
    page: name,
    path,
    transferredKB: round(total),
    lazyImagesKB: round(lazyTotal),
    byType: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, round(v)])),
    requests: bytes.size,
    fcpMs: paint.fcp === null ? null : Math.round(paint.fcp),
    lcpMs: paint.lcp === null ? null : Math.round(paint.lcp),
    loadMs,
    images,
  };
}

function round(n: number) {
  return Math.round((n / KB) * 10) / 10;
}
