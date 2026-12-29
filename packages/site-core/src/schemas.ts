import { z } from "astro:content";
import { glob } from "astro/loaders";

/**
 * The content schemas every FIRA site shares.
 *
 * Exported as pieces rather than finished collections so a site can extend
 * them: the global site adds category and league references to its news, a
 * country site does not. Composing beats copying — the fields that must agree
 * across sites (dates, drafts, provenance) are defined once, and the intake
 * Workers can rely on them wherever they post.
 */

/** Markdown files for one collection directory. */
export const markdown = (dir: string) =>
  glob({ pattern: "**/*.md", base: `./src/content/${dir}` });

/**
 * Where a piece of content came from, for traceability after the migration.
 *
 * Nullish, not just optional: the CMS writes `source: null` for an entry it
 * creates, and `optional()` alone would reject it and fail the build.
 */
export const provenance = z
  .object({
    origin: z.enum(["wordpress", "cms", "telegram", "email"]),
    id: z.union([z.number(), z.string()]).optional(),
    url: z.string().optional(),
    author: z.string().optional(),
  })
  .nullish();

/**
 * A rulebook, in whichever form it is already kept.
 *
 * A discriminated union rather than one object holding every field, so an
 * entry cannot claim to have a PDF while carrying only a link. It maps
 * one-to-one onto the CMS's variable-type widget.
 */
export const rules = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("pdf"), file: z.string().min(1) }),
    z.object({ type: z.literal("google_doc"), url: z.string().url() }),
    z.object({ type: z.literal("markdown"), content: z.string().min(1) }),
    z.object({ type: z.literal("none") }),
  ])
  .default({ type: "none" });

/**
 * The four FIRA categories. Fixed across the federation — a national
 * committee runs a different set of *leagues*, but always inside these four.
 * The ids drive both the URLs and the category colours.
 */
export const CATEGORY_IDS = ["challenge", "air", "sports", "youth"] as const;

/** A category: structural, holds leagues, may carry general rules. */
export const categoryBase = {
  title: z.string(),
  slug: z.enum(CATEGORY_IDS),
  order: z.number().default(99),
  summary: z.string().optional(),
  icon: z.string().optional(),
  draft: z.boolean().default(false),
  /**
   * Who runs the category. The Telegram id authorises this person to post
   * results and teams for any league inside it.
   */
  admin: z
    .object({
      name: z.string().default(""),
      email: z.string().default(""),
      telegram_id: z.union([z.number(), z.null()]).default(null),
    })
    .default({}),
  rules,
};

/**
 * A league: one competition inside a category.
 *
 * Which leagues exist is a per-site question. Iran runs a smart-home
 * simulation and a warehouse league that the global federation does not, and
 * skips others — so this is a normal content collection each site fills in,
 * not a fixed list.
 */
export const leagueBase = {
  title: z.string(),
  /**
   * The CMS writes `order: null` when an editor leaves the field empty; read
   * that as "last", like a missing value.
   */
  order: z
    .number()
    .nullish()
    .transform((v) => v ?? 99),
  summary: z.string().optional(),
  cover: z.string().optional(),
  coverAlt: z.string().optional(),
  draft: z.boolean().default(false),
  /**
   * This league's own rulebook. Where a league has none, its page falls back
   * to the category's — general rules and per-game rules both exist, and a
   * league inherits until someone publishes its own.
   */
  rules,
  source: provenance,
};

/** Fields common to every news entry, before a site adds its own taxonomy. */
export const newsBase = {
  title: z.string(),
  date: z.coerce.date(),
  draft: z.boolean().default(false),
  summary: z.string().optional(),
  cover: z.string().optional(),
  coverAlt: z.string().optional(),
  topics: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  source: provenance,
};

export const eventBase = {
  title: z.string(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  /** Drives which section of the site the event appears under. */
  kind: z.enum(["world", "regional", "camp", "summit"]).default("world"),
  city: z.string().optional(),
  country: z.string().optional(),
  /** The building, where it is known — "EXCO, Daegu". */
  venue: z.string().optional(),
  website: z.string().optional(),
  poster: z.string().optional(),
  posterAlt: z.string().optional(),
  /** Photograph of the host city, used full-bleed behind the front-page hero. */
  heroImage: z.string().optional(),
  heroImageAlt: z.string().optional(),
  summary: z.string().optional(),
  /** Where teams sign up, when that is a system elsewhere. */
  registerUrl: z.string().url().optional(),
  draft: z.boolean().default(false),
  source: provenance,
};

export const pageBase = {
  title: z.string(),
  // The URL comes from the filename, not a separate slug field: two pages
  // could otherwise claim the same slug and collide when routes are built.
  parent: z.string().optional(),
  /**
   * Nullish, not just optional: the WordPress exporter writes `order: null`
   * for a page with no menu position, and `optional()` alone rejects an
   * explicit null. This passed unnoticed while Astro was serving a cached
   * content store — the first clean build is where it would have surfaced.
   */
  order: z.number().nullish(),
  cover: z.string().optional(),
  draft: z.boolean().default(false),
  source: provenance,
};

/**
 * A person on a committee.
 *
 * The migration flattened these into a wall of `# Heading` lines — name, role
 * and country each became an H1, and the portraits were downloaded but lost
 * their association with anyone. People are data: a role and a face that
 * appear in a grid and change when an election does, not prose.
 */
export const personBase = {
  name: z.string(),
  role: z.string(),
  country: z.string().optional(),
  organisation: z.string().optional(),
  photo: z.string().optional(),
  photoAlt: z.string().optional(),
  /**
   * Which body this person sits on — headquarters, the advisory committee, a
   * national committee. Free text so a country site can name its own.
   */
  group: z.string().default("headquarters"),
  /**
   * For a general chair, the category they chair. Lets the organisation page
   * group and colour them the way the rest of the site treats categories.
   */
  category: z.enum(CATEGORY_IDS).optional(),
  /**
   * For a league committee member, the id of the league they serve. Their
   * league's page lists them, and the organisation page groups them by it.
   */
  league: z.string().optional(),
  /** Committees are ranked, not alphabetical: a president is not a "P". */
  order: z.number().default(99),
  email: z.string().optional(),
  website: z.string().optional(),
  draft: z.boolean().default(false),
  source: provenance,
};

export const teamBase = {
  name: z.string(),
  country: z.string().optional(),
  organisation: z.string().optional(),
  logo: z.string().optional(),
  members: z.array(z.string()).default([]),
  website: z.string().optional(),
  draft: z.boolean().default(false),
  source: provenance,
};
