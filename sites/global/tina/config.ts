/**
 * TinaCMS: visual editing for news and pages, on the page itself.
 *
 * This runs beside Sveltia (/admin), not instead of it. Both edit the same
 * Markdown files in src/content, so an entry saved in one opens in the
 * other. Tina covers only news and pages for now; everything else stays in
 * Sveltia.
 *
 * The fields mirror the Zod schemas in src/content.config.ts, which stay the
 * source of truth: the build validates whatever either editor saves. Every
 * frontmatter key an entry can carry is listed, because Tina rewrites the
 * whole frontmatter on save and would drop a key it does not know.
 *
 * The editor is at /tina/index.html (Sveltia keeps /admin). See
 * src/tina/README.md for running it.
 */
import { defineConfig, type Collection, type TinaField } from "tinacms";

/**
 * CATEGORY_IDS in packages/site-core/src/schemas.ts. Copied rather than
 * imported: that module pulls in Astro's content runtime, which Tina's config
 * bundler cannot load. The build rejects any id that drifts from it.
 */
const categoryIds = ["challenge", "air", "sports", "youth"];

const branch =
  process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || "main";

/** Where a migrated entry came from. Kept so the "originally published" link survives a save. */
const source: TinaField = {
  type: "object",
  name: "source",
  label: "Source",
  description: "Where this came from. Leave as it is.",
  fields: [
    {
      type: "string",
      name: "origin",
      label: "Origin",
      options: ["wordpress", "cms", "telegram", "email"],
    },
    { type: "number", name: "id", label: "Original ID" },
    { type: "string", name: "url", label: "Original URL" },
  ],
};

const body: TinaField = {
  type: "rich-text",
  name: "body",
  label: "Body",
  isBody: true,
};

const news: Collection = {
  name: "news",
  label: "News",
  path: "src/content/news",
  format: "md",
  ui: {
    router: ({ document }) => `/news/${document._sys.filename}/`,
  },
  defaultItem: () => ({
    date: new Date().toISOString(),
    draft: false,
    source: { origin: "cms" },
  }),
  fields: [
    { type: "string", name: "title", label: "Title", isTitle: true, required: true },
    { type: "datetime", name: "date", label: "Date", required: true },
    { type: "boolean", name: "draft", label: "Draft (hidden from the site)" },
    {
      type: "string",
      name: "summary",
      label: "Summary",
      description: "One or two sentences, shown under the title and on news cards.",
      ui: { component: "textarea" },
    },
    { type: "image", name: "cover", label: "Cover image" },
    { type: "string", name: "coverAlt", label: "Cover image description" },
    {
      type: "string",
      name: "categories",
      label: "Categories",
      list: true,
      options: categoryIds,
    },
    { type: "string", name: "leagues", label: "Leagues (IDs)", list: true },
    { type: "string", name: "topics", label: "Topics", list: true },
    { type: "string", name: "tags", label: "Tags", list: true },
    source,
    body,
  ],
};

const pages: Collection = {
  name: "page",
  label: "Pages",
  path: "src/content/pages",
  format: "md",
  ui: {
    router: ({ document }) => `/${document._sys.filename}/`,
  },
  defaultItem: () => ({ draft: false, source: { origin: "cms" } }),
  fields: [
    { type: "string", name: "title", label: "Title", isTitle: true, required: true },
    { type: "boolean", name: "draft", label: "Draft (hidden from the site)" },
    { type: "image", name: "cover", label: "Cover image" },
    { type: "string", name: "parent", label: "Parent page" },
    { type: "number", name: "order", label: "Menu order" },
    source,
    body,
  ],
};

export default defineConfig({
  branch,
  // From tina.io once a TinaCloud project exists. Without them Tina runs in
  // local mode: no sign-in, and saves write straight to the files on disk.
  clientId: process.env.PUBLIC_TINA_CLIENT_ID ?? null,
  token: process.env.TINA_TOKEN ?? null,

  build: {
    // Sveltia already owns /admin.
    outputFolder: "tina",
    publicFolder: "public",
  },
  media: {
    tina: {
      mediaRoot: "uploads",
      publicFolder: "public",
    },
  },
  schema: {
    collections: [news, pages],
  },
});
