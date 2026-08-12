/**
 * Turns a site's theme.config.json into the CSS custom properties that
 * packages/theme reads. This is the whole of the "reskin without forking"
 * mechanism: a country site ships a different config and nothing else.
 */

/** Map config colours onto the --site-* variables tokens.css falls back from. */
export function brandVariables(config) {
  const c = config?.colors ?? {};
  // primary/onPrimary paint whole brand areas (header, footer, hero); accent is
  // a foreground for links and buttons. The dark values are separate because
  // a surface must get darker while an accent must get lighter.
  const pairs = {
    "--site-primary": c.primary,
    "--site-accent": c.accent,
    "--site-on-primary": c.onPrimary,
    "--site-primary-dark": c.primaryDark,
    "--site-accent-dark": c.accentDark,
    "--site-on-primary-dark": c.onPrimaryDark,
  };

  return Object.entries(pairs)
    .filter(([, value]) => Boolean(value))
    .map(([name, value]) => `${name}:${value}`)
    .join(";");
}

/** Ordered category identifiers, matching the --category-* tokens. */
export const CATEGORY_ORDER = ["challenge", "air", "sports", "youth"];

/** The CSS variable holding a category's hue. Leagues inherit their category's. */
export function categoryColor(id) {
  return CATEGORY_ORDER.includes(id) ? `var(--category-${id})` : "var(--ink-muted)";
}
