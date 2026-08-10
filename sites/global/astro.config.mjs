import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

import site from "./theme.config.json" with { type: "json" };

export default defineConfig({
  site: site.url,
  integrations: [sitemap()],
  build: {
    // Emit /news/slug/index.html so URLs stay directory-style, matching the
    // WordPress permalinks the old site has been indexed under.
    format: "directory",
  },
  markdown: {
    shikiConfig: { theme: "github-dark", wrap: true },
  },
});
