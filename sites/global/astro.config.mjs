import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import siteCore from "@fira/site-core";

import site from "./theme.config.json" with { type: "json" };
import { redirects, toRedirectsFile } from "./src/redirects.mjs";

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
  integrations: [siteCore({ locale: site.locale }), sitemap(), cloudflareRedirects],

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
