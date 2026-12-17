import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { satteri } from "@astrojs/markdown-satteri";

import headingLevels from "./heading-levels.mjs";

/**
 * The routes every FIRA site gets for free.
 *
 * News, events, standalone pages, the feed and the 404 are the same everywhere
 * — only the content and the branding differ. They live here so a fix lands on
 * every site at once, rather than being copied into each and drifting.
 *
 * Deliberately absent: the front page. It is the one route that genuinely
 * differs per site — the global site opens with the categories, Iran with its
 * own competition — so each site writes its own rather than bending a shared
 * one out of shape with configuration.
 */
const ROUTES = [
  { pattern: "/news", entrypoint: "pages/news/index.astro" },
  { pattern: "/news/[...slug]", entrypoint: "pages/news/[...slug].astro" },
  { pattern: "/events", entrypoint: "pages/events/index.astro" },
  { pattern: "/events/[...slug]", entrypoint: "pages/events/[...slug].astro" },
  { pattern: "/categories", entrypoint: "pages/categories/index.astro" },
  { pattern: "/categories/[category]", entrypoint: "pages/categories/[category]/index.astro" },
  {
    pattern: "/categories/[category]/[league]",
    entrypoint: "pages/categories/[category]/[league].astro",
  },
  // Only for sites that have a people collection to render — see below.
  { pattern: "/organization", entrypoint: "pages/organization.astro", needs: "people" },
  { pattern: "/rss.xml", entrypoint: "pages/rss.xml.ts" },
  { pattern: "/404", entrypoint: "pages/404.astro" },
  // Last: a catch-all would otherwise swallow the routes above.
  { pattern: "/[...slug]", entrypoint: "pages/[...slug].astro" },
];

/** Where a site would put its own copy of an injected route. */
function localOverride(root, entrypoint) {
  const relative = entrypoint.replace(/^pages\//, "");
  return new URL(`src/pages/${relative}`, root);
}

/**
 * @param {object} [options]
 * @param {string} [options.locale] BCP-47 tag from the site's theme.config.json.
 *   Decides which webfont is shipped.
 * @param {string[]} [options.exclude] Route patterns this site does not want
 *   at all — a country site has no use for the global feed, say.
 * @param {URL} [options.editing] A module that wires a visual editor into the
 *   shared news and page routes; see editing/none.ts for its shape. Left out,
 *   those routes build exactly as they would with no editor at all.
 */
export default function siteCore({ locale = "en", exclude = [], editing } = {}) {
  return {
    name: "@fira/site-core",
    hooks: {
      "astro:config:setup": ({ config, injectRoute, injectScript, updateConfig, logger }) => {
        // The shared pages live in a package and so cannot reach a site's
        // theme.config.json by relative path. An alias lets them import it by
        // a stable name, and each site resolves it to its own file.
        updateConfig({
          // Entry bodies sit under their page's own <h1>; see the plugin.
          markdown: { processor: satteri({ mdastPlugins: [headingLevels] }) },
          vite: {
            resolve: {
              alias: {
                "virtual:fira/site": fileURLToPath(new URL("theme.config.json", config.root)),
                "virtual:fira/editing": fileURLToPath(
                  editing ?? new URL("./editing/none.ts", import.meta.url),
                ),
              },
              // These packages ship .astro and .ts source rather than built
              // output, so Vite has to process them instead of handing them to
              // Node — which has no idea what a .astro file is.
              noExternal: ["@fira/site-core", "@fira/ui", "@fira/theme"],
            },
          },
        });

        const overridden = [];

        for (const { pattern, entrypoint, needs } of ROUTES) {
          if (exclude.includes(pattern)) continue;

          // Some pages only make sense with content behind them. An empty
          // Organization page on a site with no committee listed is worse
          // than no page: it is a dead link in the nav and in the sitemap.
          if (needs) {
            const dir = fileURLToPath(new URL(`src/content/${needs}`, config.root));
            if (!existsSync(dir) || readdirSync(dir).filter((f) => f.endsWith(".md")).length === 0) {
              continue;
            }
          }

          // A site can replace any shared page by creating the same file
          // itself. Checking here rather than letting both routes exist means
          // the override is unambiguous instead of a collision warning whose
          // winner depends on Astro's internal ordering.
          if (existsSync(fileURLToPath(localOverride(config.root, entrypoint)))) {
            overridden.push(pattern);
            continue;
          }

          injectRoute({ pattern, entrypoint: `@fira/site-core/${entrypoint}` });
        }

        /*
         * Stylesheets, in order — and the order is the point.
         *
         * The font file overrides design tokens (Persian wants a different
         * family, looser leading and no letter-spacing), so it has to come
         * after the tokens it is overriding. Leaving the tokens import in the
         * layout put it second, and every one of those overrides silently
         * lost to the defaults.
         *
         * The font file is per-site because the scripts differ: shipping a
         * Persian face to an English site, or the reverse, is dead weight on
         * every page load.
         */
        const fonts = locale.startsWith("fa") ? "fonts-fa" : "fonts-latin";
        injectScript("page-ssr", `import "@fira/theme/tokens.css";`);
        injectScript("page-ssr", `import "@fira/theme/${fonts}.css";`);

        if (overridden.length) {
          logger.info(`site provides its own ${overridden.join(", ")}`);
        }
      },
    },
  };
}
