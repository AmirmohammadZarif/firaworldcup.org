/**
 * URLs the WordPress site published that must keep working.
 *
 * The old site nested leagues under their category — /leagues/fira-sports/
 * hurocup/ — and filed their news under /category/leagues/fira-<category>/.
 * Those addresses are printed in papers and linked from national event sites,
 * so they cannot start 404ing the day the DNS moves.
 *
 * This is the single source for both consumers: Astro's own `redirects`, which
 * makes them work in dev and preview, and the `_redirects` file, which turns
 * them into real 301s on Cloudflare Pages. A meta-refresh page does redirect a
 * reader, but a migration wants the status code — it is what carries the
 * search ranking across to the new address.
 */

import fs from "node:fs";

/** league slug -> the category it is played under. */
const LEAGUES = {
  "autonomous-cars": "challenge",
  "autonomous-cars-simulation-u19-pro": "challenge",
  "innovation-and-business": "challenge",
  "innovation-and-business-u19": "challenge",
  "autonomous-race": "air",
  "autonomous-race-u19": "air",
  "emergency-service-indoor": "air",
  "emergency-service-outdoor": "air",
  androsot: "sports",
  hurocup: "sports",
  robosot: "sports",
  "cliff-hanger": "youth",
  "drc-explorer": "youth",
  "hurocup-junior": "youth",
  "mission-impossible": "youth",
  "sports-robot": "youth",
};

/** WordPress category slug -> our category id. */
const WP_CATEGORIES = {
  "fira-challenges": "challenge",
  "fira-air": "air",
  "fira-sports": "sports",
  "fira-youth": "youth",
};

/**
 * Where each migrated entry used to live, read from the `source.url` the
 * WordPress export wrote into its frontmatter.
 *
 * WordPress filed posts under whichever category they were first given —
 * /research/fira-world-summit-2021/important-dates/, /uncategorized/
 * submission-3/, /education/frontier/fira_frontier_camp_2017/ — and those
 * addresses were mailed out in calls for papers. Here every post is at
 * /news/<slug>, so each old address gets a redirect to it. Reading the map
 * from the content means renaming a file cannot silently orphan its old URL.
 */
function migrated(collection, to) {
  const dir = new URL(`./content/${collection}/`, import.meta.url);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /\.mdx?$/.test(name))
    .flatMap((name) => {
      const text = fs.readFileSync(new URL(name, dir), "utf8");
      if (/^draft:\s*true\s*$/m.test(text)) return [];
      const url = text.match(/^source:\s*\n(?:[ \t]+[^\n]*\n)*?[ \t]+url:\s*["']?([^\s"']+)/m)?.[1];
      if (!url) return [];
      const from = new URL(url).pathname.replace(/\/+$/, "");
      const target = to(name.replace(/\.mdx?$/, ""));
      return from && from !== target ? [[from, target]] : [];
    });
}

/** Pages with no body are not built, so their old address has nowhere to go. */
const UNBUILT_PAGES = new Set(["home", "upcoming-event", "videos"]);

export const redirects = {
  "/leagues": "/categories",
  "/category/leagues": "/categories",

  // A sixth category on the old site, folded into FIRA Challenges here.
  "/leagues/fira-simulation": "/categories/challenge",
  "/category/leagues/fira-simulation": "/categories/challenge",
  "/leagues/fira-simulation/autonomous-cars-simulation-u19-pro":
    "/categories/challenge/autonomous-cars-simulation-u19-pro",
  // SimuroSot was retired before the migration; send readers to its category.
  "/leagues/fira-sports/simurosot": "/categories/sports",

  // WordPress category archives. News is one list here, filtered by tag.
  "/category/news": "/news",
  "/category/research": "/news",
  "/category/research/fira-world-summit-2021": "/news",
  "/category/research/fira-world-summit-2022": "/news",
  "/category/uncategorized": "/news",
  "/category/education": "/fira-education",
  "/category/education/frontier": "/fira-frontier",
  "/category/organization": "/organization",

  // The committee pages became sections of one organization page.
  "/organization/headquarters": "/organization",
  "/organization/executive-committees": "/organization",
  "/organization/fira-advisory-committee": "/organization",

  // Empty on the old site too; events are listed here.
  "/upcoming-event": "/events",
  "/events/iran-fira-roboworld-cup-2023": "/events",

  ...Object.fromEntries(migrated("news", (slug) => `/news/${slug}`)),
  ...Object.fromEntries(
    migrated("pages", (slug) => `/${slug}`).filter(
      ([, to]) => !UNBUILT_PAGES.has(to.slice(1)),
    ),
  ),

  ...Object.fromEntries(
    Object.entries(WP_CATEGORIES).flatMap(([wp, id]) => [
      [`/leagues/${wp}`, `/categories/${id}`],
      [`/category/leagues/${wp}`, `/categories/${id}`],
    ]),
  ),

  ...Object.fromEntries(
    Object.entries(LEAGUES).map(([league, category]) => [
      `/leagues/${WP_CATEGORY_SLUG(category)}/${league}`,
      `/categories/${category}/${league}`,
    ]),
  ),
};

/** Our category id back to the slug WordPress used in its URLs. */
function WP_CATEGORY_SLUG(id) {
  return Object.keys(WP_CATEGORIES).find((slug) => WP_CATEGORIES[slug] === id);
}

/** The same map in Cloudflare Pages' `_redirects` format. */
export function toRedirectsFile() {
  const lines = [
    "# Generated at build time from src/redirects.mjs — do not edit by hand.",
    "# Cloudflare Pages evaluates these before static assets, so these 301s",
    "# take precedence over the meta-refresh pages Astro also emits.",
    "",
    ...Object.entries(redirects).map(([from, to]) => `${from} ${to} 301`),
    "",
  ];
  return lines.join("\n");
}
