/**
 * Social links from a site's config, as [display name, url] pairs.
 *
 * The config keys are ids — "instagram", "telegram" — and were being printed
 * as-is, lowercase, in the middle of a Persian footer. These are proper nouns
 * and read the same in every language, so they are mapped rather than
 * translated.
 */
const NETWORKS: Record<string, string> = {
  instagram: "Instagram",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  telegram: "Telegram",
  aparat: "آپارات",
  x: "X",
  facebook: "Facebook",
};

export function socialLinks(social: Record<string, string> = {}) {
  return Object.entries(social)
    .filter(([, url]) => Boolean(url))
    .map(([name, url]) => [NETWORKS[name] ?? name, url] as const);
}
