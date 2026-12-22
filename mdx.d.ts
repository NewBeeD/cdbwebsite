// remark-mdx-frontmatter adds a named `frontmatter` export to every MDX file. Its shape is
// whatever the YAML says, so it is `unknown` here and checked by lib/content.ts and
// lib/manifesto.ts before use.
declare module "*.mdx" {
  export const frontmatter: unknown;
}
