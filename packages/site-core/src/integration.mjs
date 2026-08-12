import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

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
 */
export default function siteCore({ locale = "en", exclude = [] } = {}) {
  return {
    name: "@fira/site-core",
    hooks: {
      "astro:config:setup": ({ config, injectRoute, injectScript, updateConfig, logger }) => {
        // The shared pages live in a package and so cannot reach a site's
        // theme.config.json by relative path. An alias lets them import it by
        // a stable name, and each site resolves it to its own file.
        updateConfig({
          vite: {
            resolve: {
              alias: {
                "virtual:fira/site": fileURLToPath(new URL("theme.config.json", config.root)),
              },
            },
          },
        });

        const overridden = [];

        for (const { pattern, entrypoint } of ROUTES) {
          if (exclude.includes(pattern)) continue;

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

        // Fonts are per-site because the scripts differ: shipping a Persian
        // face to an English site, or the reverse, is dead weight on every
        // page load. `page-ssr` puts the import in front of every page's
        // styles without each page having to remember it.
        const fonts = locale.startsWith("fa") ? "fonts-fa" : "fonts-latin";
        injectScript("page-ssr", `import "@fira/theme/${fonts}.css";`);

        if (overridden.length) {
          logger.info(`site provides its own ${overridden.join(", ")}`);
        }
      },
    },
  };
}
