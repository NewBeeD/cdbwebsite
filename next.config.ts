import createMDX from "@next/mdx";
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
