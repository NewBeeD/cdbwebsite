import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import { IMAGE_CACHE_SECONDS, publicFileCacheHeaders } from "./lib/cache-headers";
import { securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  // Render runs this as a plain Node Web Service: `node .next/standalone/server.js`.
  // `npm run build` copies public/ and .next/static/ into the standalone folder.
  output: "standalone",
  poweredByHeader: false,
  // CSP and the other security headers on every page and route (lib/security-headers.ts).
  // Hashed static chunks only get nosniff: CSP and the rest act on documents, and leaving
  // them off the ~10 script/style requests keeps several KB off each first view.
  //
  // Caching, so repeat visits on mobile data stay light (lib/cache-headers.ts): hashed
  // /_next/static files are already cached for a year by Next itself; public/ files (the
  // PDFs, the favicon) keep a day and revalidate in the background; optimised images a month.
  async headers() {
    return [
      {
        source: "/_next/static/:path*",
        headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
      },
      { source: "/((?!_next/static/).*)", headers: securityHeaders() },
      ...publicFileCacheHeaders(),
    ];
  },
  // Files read with fs at request time, which tracing can't see: the link-preview font.
  outputFileTracingIncludes: {
    "/**": ["./lib/og/*.woff"],
  },
  cacheComponents: true,
  experimental: {
    serverActions: {
      // Receipt photos straight from a phone camera (they are shrunk on the server).
      bodySizeLimit: "12mb",
    },
  },
  partialPrefetching: true,
  images: {
    // Smallest formats first, for weak mobile data. Optimised on the Node server by sharp.
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: IMAGE_CACHE_SECONDS,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Written content (the manifesto, About, later the policies) is MDX in content/, imported
// by the pages that show it, never routed directly. YAML frontmatter becomes a named
// `frontmatter` export, checked by lib/content/*.ts. Plugins are named by string so
// Turbopack can load them.
const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-frontmatter", "remark-mdx-frontmatter"],
  },
});

export default withMDX(nextConfig);
