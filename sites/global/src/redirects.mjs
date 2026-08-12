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

export const redirects = {
  "/leagues": "/categories",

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
