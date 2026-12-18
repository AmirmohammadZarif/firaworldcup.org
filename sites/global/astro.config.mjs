import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import siteCore from "@fira/site-core";

import site from "./theme.config.json" with { type: "json" };
import { redirects, toRedirectsFile } from "./src/redirects.mjs";

/**
 * Visual editing with TinaCMS, switched on by `npm run tina` /
 * `npm run build:tina`, or by TINA_EDITING=1 (see src/tina/README.md). Off, which is the default and what production builds
 * today, nothing below changes the site: no Tina code, no server route, and
 * the same static HTML as before.
 *
 * On, Tina gets one route that renders on demand (/tina-island/[name], the
 * live preview while someone types), so the build needs a server adapter:
 * Node locally, Vercel when Vercel is building.
 */
const editing =
  process.env.TINA_EDITING === "1" ||
  ["tina", "build:tina"].includes(process.env.npm_lifecycle_event ?? "");

async function editingSetup() {
  if (!editing) return { integrations: [], adapter: undefined };
  const { default: tina } = await import("@tinacms/astro/integration");
  const adapter = process.env.VERCEL
    ? (await import("@astrojs/vercel")).default()
    : (await import("@astrojs/node")).default({ mode: "standalone" });
  const islandRoute = {
    name: "fira:tina-island-route",
    hooks: {
      "astro:config:setup": ({ injectRoute }) =>
        injectRoute({ pattern: "/tina-island/[name]", entrypoint: "./src/tina/island-route.ts" }),
    },
  };
  return { integrations: [tina(), islandRoute], adapter };
}

const tinaEditing = await editingSetup();

/**
 * Writes Cloudflare Pages' `_redirects` alongside the built site, from the
 * same map Astro uses, so the two cannot drift apart.
 */
const cloudflareRedirects = {
  name: "fira:cloudflare-redirects",
  hooks: {
    "astro:build:done": async ({ dir, logger }) => {
      const path = new URL("_redirects", dir);
      await writeFile(fileURLToPath(path), toRedirectsFile(), "utf8");
      logger.info(`wrote _redirects (${Object.keys(redirects).length} rules)`);
    },
  },
};

export default defineConfig({
  site: site.url,
  // siteCore injects the pages every FIRA site shares — news, events,
  // standalone pages, the feed, the 404. This site adds only its own: the
  // front page and the category and league routes.
  integrations: [
    siteCore({
      locale: site.locale,
      editing: editing ? new URL("./src/tina/editing.ts", import.meta.url) : undefined,
    }),
    sitemap(),
    cloudflareRedirects,
    ...tinaEditing.integrations,
  ],
  adapter: tinaEditing.adapter,

  // Kept in Astro too, so the same URLs resolve in dev and preview where the
  // Cloudflare rules do not apply.
  redirects,

  build: {
    // Emit /news/slug/index.html so URLs stay directory-style, matching the
    // WordPress permalinks the old site has been indexed under.
    format: "directory",
  },

  markdown: {
    shikiConfig: { theme: "github-dark", wrap: true },
  },
});
