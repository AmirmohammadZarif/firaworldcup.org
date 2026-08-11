import { defineCollection, reference, z } from "astro:content";
import { glob } from "astro/loaders";

/** Markdown files for one collection directory. */
const markdown = (dir: string) => glob({ pattern: "**/*.md", base: `./src/content/${dir}` });

/**
 * Content schemas.
 *
 * These are the contract between the Markdown files, the CMS forms HQ editors
 * see, and the bot/email intake that writes new entries. Fields the WordPress
 * migration could not always fill are optional; anything required here would
 * break the build for the 49 imported articles that lack it.
 */

/** Where a piece of content came from, for traceability after the migration. */
const provenance = z
  .object({
    origin: z.enum(["wordpress", "cms", "telegram", "email"]),
    id: z.union([z.number(), z.string()]).optional(),
    url: z.string().optional(),
    author: z.string().optional(),
  })
  .optional();

const LEAGUE_IDS = ["challenge", "air", "sports", "youth", "simulation"] as const;

const news = defineCollection({
  loader: markdown("news"),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().default(false),
    summary: z.string().optional(),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
    /** A post can belong to more than one league — simulation events sit in two. */
    leagues: z.array(z.enum(LEAGUE_IDS)).default([]),
    topics: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    source: provenance,
  }),
});

const leagues = defineCollection({
  loader: markdown("leagues"),
  schema: z.object({
    title: z.string(),
    slug: z.enum(LEAGUE_IDS),
    order: z.number().default(99),
    summary: z.string().optional(),
    icon: z.string().optional(),
    draft: z.boolean().default(false),
    /** Named owner; the Telegram id authorises them to post results and teams. */
    admin: z
      .object({
        name: z.string().default(""),
        email: z.string().default(""),
        telegram_id: z.union([z.number(), z.null()]).default(null),
      })
      .default({}),
    /**
     * Rules come in whichever form the league already keeps them in.
     *
     * A discriminated union rather than one object with every field, so a
     * league cannot be saved claiming to have a PDF while carrying only a
     * link. It also matches the CMS's variable-type widget one-to-one: the
     * editor picks the type and is shown only that type's field.
     */
    rules: z
      .discriminatedUnion("type", [
        z.object({ type: z.literal("pdf"), file: z.string().min(1) }),
        z.object({ type: z.literal("google_doc"), url: z.string().url() }),
        z.object({ type: z.literal("markdown"), content: z.string().min(1) }),
        z.object({ type: z.literal("none") }),
      ])
      .default({ type: "none" }),
  }),
});

const events = defineCollection({
  loader: markdown("events"),
  schema: z.object({
    title: z.string(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date().optional(),
    /** Drives which section of the site the event appears under. */
    kind: z.enum(["world", "regional", "camp", "summit"]).default("world"),
    city: z.string().optional(),
    country: z.string().optional(),
    website: z.string().optional(),
    poster: z.string().optional(),
    summary: z.string().optional(),
    draft: z.boolean().default(false),
    source: provenance,
  }),
});

const results = defineCollection({
  loader: markdown("results"),
  schema: z.object({
    title: z.string(),
    league: z.enum(LEAGUE_IDS),
    /**
     * Optional because the intake paths cannot supply it: a result phoned in
     * over Telegram names a league and a date, not an event entry. Required
     * here would mean one such message failing validation and taking the whole
     * site build down with it — `draft: true` does not exempt an entry from
     * validation. The CMS still requires it, because an editor has the
     * information to hand.
     */
    event: reference("events").optional(),
    date: z.coerce.date(),
    /** Ordered standings. Rank is explicit so ties can repeat a position. */
    standings: z
      .array(
        z.object({
          rank: z.number(),
          team: z.string(),
          country: z.string().optional(),
          score: z.union([z.number(), z.string()]).optional(),
        }),
      )
      .default([]),
    draft: z.boolean().default(false),
    source: provenance,
  }),
});

const teams = defineCollection({
  loader: markdown("teams"),
  schema: z.object({
    name: z.string(),
    country: z.string().optional(),
    organisation: z.string().optional(),
    logo: z.string().optional(),
    leagues: z.array(z.enum(LEAGUE_IDS)).default([]),
    members: z.array(z.string()).default([]),
    website: z.string().optional(),
    draft: z.boolean().default(false),
    source: provenance,
  }),
});

const pages = defineCollection({
  loader: markdown("pages"),
  schema: z.object({
    title: z.string(),
    // The URL comes from the filename, not a separate slug field: two pages
    // could otherwise claim the same slug and collide when routes are built.
    parent: z.string().optional(),
    order: z.number().optional(),
    cover: z.string().optional(),
    draft: z.boolean().default(false),
    source: provenance,
  }),
});

export const collections = { news, leagues, events, results, teams, pages };
