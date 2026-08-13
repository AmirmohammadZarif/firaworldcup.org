import { defineCollection, reference, z } from "astro:content";
import {
  CATEGORY_IDS,
  categoryBase,
  eventBase,
  leagueBase,
  markdown,
  newsBase,
  pageBase,
  personBase,
  provenance,
  teamBase,
} from "@fira/site-core/schemas";

/**
 * Content schemas for the global site.
 *
 * The shapes every FIRA site shares come from @fira/site-core; what is added
 * here is the global federation's own taxonomy — news filed under categories,
 * leagues that reference the category they are played under, results that
 * reference an event. A country site composes the same base with its own.
 */

const news = defineCollection({
  loader: markdown("news"),
  schema: z.object({
    ...newsBase,
    /** A post can be filed under more than one category. */
    categories: z.array(z.enum(CATEGORY_IDS)).default([]),
    /** …and can also point at the specific leagues it concerns. */
    leagues: z.array(reference("leagues")).default([]),
  }),
});

const categories = defineCollection({
  loader: markdown("categories"),
  schema: z.object(categoryBase),
});

const leagues = defineCollection({
  loader: markdown("leagues"),
  schema: z.object({
    ...leagueBase,
    /** The category this league is played under. */
    category: reference("categories"),
  }),
});

const events = defineCollection({
  loader: markdown("events"),
  schema: z.object(eventBase),
});

const results = defineCollection({
  loader: markdown("results"),
  schema: z.object({
    title: z.string(),
    league: reference("leagues"),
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
    ...teamBase,
    leagues: z.array(reference("leagues")).default([]),
  }),
});

const pages = defineCollection({
  loader: markdown("pages"),
  schema: z.object(pageBase),
});

const people = defineCollection({
  loader: markdown("people"),
  schema: z.object(personBase),
});

export const collections = { news, categories, leagues, events, results, teams, pages, people };
