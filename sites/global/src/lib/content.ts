import { getCollection } from "astro:content";

/**
 * Queries specific to the global site's taxonomy.
 *
 * The shared ones — news, events, pages — come from @fira/site-core and are
 * re-exported here so a route has a single place to import from.
 */
export { getNews, getPages, getEvents, getEventGroups, hasFinished } from "@fira/site-core/content";

import { getNews } from "@fira/site-core/content";

const published = <T extends { data: { draft?: boolean } }>(entries: T[]) =>
  entries.filter((entry) => !entry.data.draft);

/** The four FIRA categories, in presentation order. */
export async function getCategories() {
  const entries = published(await getCollection("categories"));
  return entries.sort((a, b) => a.data.order - b.data.order);
}

/** Every league, ordered within its category. */
export async function getLeagues() {
  const entries = published(await getCollection("leagues"));
  return entries.sort(
    (a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title),
  );
}

/** The leagues played under one category. */
export async function getLeaguesIn(category: string) {
  const leagues = await getLeagues();
  return leagues.filter((league) => league.data.category.id === category);
}

/**
 * Each category with its leagues attached — what the categories index and the
 * front page both need, without either re-deriving the grouping.
 */
export async function getCategoriesWithLeagues() {
  const [categories, leagues] = await Promise.all([getCategories(), getLeagues()]);
  return categories.map((category) => ({
    category,
    leagues: leagues.filter((league) => league.data.category.id === category.data.slug),
  }));
}

/** News filed under a given category. */
export async function getNewsForCategory(category: string) {
  const entries = await getNews();
  return entries.filter((entry) => entry.data.categories.includes(category as never));
}

/** News that names a specific league. */
export async function getNewsForLeague(leagueId: string) {
  const entries = await getNews();
  return entries.filter((entry) => entry.data.leagues.some((ref) => ref.id === leagueId));
}
