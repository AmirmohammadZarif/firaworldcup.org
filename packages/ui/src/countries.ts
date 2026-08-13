/**
 * Country names to ISO 3166-1 alpha-2 codes.
 *
 * Country is free text in the content — it is written by whoever files the
 * entry, in whatever language the site is in — so this maps what people
 * actually write rather than a canonical list. Every name here was taken from
 * the real content: both "Brazil" and "Brasil" appear, both "Korea" and "South
 * Korea", and the Iran site writes "ایران".
 *
 * An unknown name returns null and the caller shows no flag. Showing the wrong
 * country's flag beside a person's name is worse than showing none, so there
 * is no fuzzy matching here on purpose.
 */

const CODES: Record<string, string> = {
  // As written in the content today.
  "south korea": "kr",
  korea: "kr",
  "republic of korea": "kr",
  germany: "de",
  china: "cn",
  iran: "ir",
  "ایران": "ir",
  canada: "ca",
  taiwan: "tw",
  "chinese taipei": "tw",
  "united kingdom": "gb",
  uk: "gb",
  singapore: "sg",
  brazil: "br",
  brasil: "br",
  austria: "at",
  australia: "au",
  "united states": "us",
  usa: "us",
  "united states of america": "us",
  "türkiye": "tr",
  turkiye: "tr",
  turkey: "tr",
  russia: "ru",
  "new zealand": "nz",
  malaysia: "my",
  india: "in",
  france: "fr",

  // Likely to turn up as the federation grows.
  japan: "jp",
  netherlands: "nl",
  spain: "es",
  italy: "it",
  portugal: "pt",
  poland: "pl",
  mexico: "mx",
  colombia: "co",
  argentina: "ar",
  chile: "cl",
  "south africa": "za",
  egypt: "eg",
  indonesia: "id",
  thailand: "th",
  vietnam: "vn",
  philippines: "ph",
  pakistan: "pk",
  bangladesh: "bd",
  "sri lanka": "lk",
  switzerland: "ch",
  sweden: "se",
  norway: "no",
  denmark: "dk",
  finland: "fi",
  belgium: "be",
  czechia: "cz",
  "czech republic": "cz",
  hungary: "hu",
  romania: "ro",
  greece: "gr",
  ukraine: "ua",
  israel: "il",
  "saudi arabia": "sa",
  "united arab emirates": "ae",
  qatar: "qa",
  iraq: "iq",
  afghanistan: "af",
  azerbaijan: "az",
  kazakhstan: "kz",
  uzbekistan: "uz",
  "hong kong": "hk",
  nigeria: "ng",
  kenya: "ke",
  morocco: "ma",
  tunisia: "tn",
};

/**
 * Values that appear in the country field but are not countries.
 *
 * The competition history has online and multi-nation editions, and those
 * rows still need a host column. Listed explicitly so they resolve to "no
 * flag" rather than falling through as an unrecognised name a maintainer
 * might later try to "fix".
 */
const NOT_A_COUNTRY = new Set(["world-wide", "worldwide", "world wide", "multi-nation", "online"]);

/** The ISO code for a country name, or null when there is no confident match. */
export function countryCode(name: string | undefined | null): string | null {
  if (!name) return null;

  const key = name.trim().toLowerCase();
  if (NOT_A_COUNTRY.has(key)) return null;
  if (CODES[key]) return CODES[key];

  // Content sometimes carries a city and country in one field —
  // "Markham, Ontario, Canada". The country is the last part.
  if (key.includes(",")) {
    const last = key.split(",").pop()!.trim();
    if (CODES[last]) return CODES[last];
  }

  // Already a code.
  if (/^[a-z]{2}$/.test(key)) return key;

  return null;
}
