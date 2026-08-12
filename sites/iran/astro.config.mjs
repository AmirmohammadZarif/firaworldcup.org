import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import siteCore from "@fira/site-core";

import site from "./theme.config.json" with { type: "json" };

/**
 * The Iran national committee's site.
 *
 * Almost nothing here: the pages come from @fira/site-core, the look from
 * theme.config.json. What makes this site Persian — right-to-left layout, the
 * Vazirmatn face, Jalali dates — follows from `locale` alone, which is the
 * whole point of the shared package.
 */
export default defineConfig({
  site: site.url,
  integrations: [siteCore({ locale: site.locale }), sitemap()],

  build: {
    format: "directory",
  },

  markdown: {
    shikiConfig: { theme: "github-dark", wrap: true },
  },
});
