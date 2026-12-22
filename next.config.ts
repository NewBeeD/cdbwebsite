import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Render runs this as a plain Node Web Service: `node .next/standalone/server.js`.
  // `npm run build` copies public/ and .next/static/ into the standalone folder.
  output: "standalone",
  // Files read with fs at request time, which tracing can't see: the link-preview font.
  outputFileTracingIncludes: {
    "/**": ["./lib/og/*.woff"],
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Smallest formats first, for weak mobile data. Optimised on the Node server by sharp.
    formats: ["image/avif", "image/webp"],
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

export default nextConfig;
