import { defineCollection, reference, z } from "astro:content";
import {
  categoryBase,
  eventBase,
  leagueBase,
  markdown,
  newsBase,
  pageBase,
  teamBase,
} from "@fira/site-core/schemas";

/**
 * Content schemas for the Iran site.
 *
 * The same four categories as the federation, but Iran's own set of leagues
 * inside them — a smart-home simulation and a warehouse league the global
 * site does not run, and no AndroSot. That is exactly why leagues are content
 * rather than a fixed list in code.
 */

const news = defineCollection({
  loader: markdown("news"),
  schema: z.object({
    ...newsBase,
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
    category: reference("categories"),
  }),
});

const events = defineCollection({ loader: markdown("events"), schema: z.object(eventBase) });
const pages = defineCollection({ loader: markdown("pages"), schema: z.object(pageBase) });

const teams = defineCollection({
  loader: markdown("teams"),
  schema: z.object({
    ...teamBase,
    leagues: z.array(reference("leagues")).default([]),
  }),
});

export const collections = { news, categories, leagues, events, pages, teams };
