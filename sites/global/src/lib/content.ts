import { getCollection, type CollectionEntry } from "astro:content";

/**
 * Shared content queries.
 *
 * Drafts are filtered here rather than in each route, so an unfinished entry
 * cannot leak onto one page because a route forgot to check.
 */

const published = <T extends { data: { draft?: boolean } }>(entries: T[]) =>
  entries.filter((entry) => !entry.data.draft);

export async function getNews() {
  const entries = published(await getCollection("news"));
  return entries.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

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
 * Each category with its leagues attached — what the leagues index and the
 * front page both need, without either re-deriving the grouping.
 */
export async function getCategoriesWithLeagues() {
  const [categories, leagues] = await Promise.all([getCategories(), getLeagues()]);
  return categories.map((category) => ({
    category,
    leagues: leagues.filter((league) => league.data.category.id === category.data.slug),
  }));
}

export async function getPages() {
  return published(await getCollection("pages"));
}

/** Every event, newest first. */
export async function getEvents() {
  const entries = published(await getCollection("events"));
  return entries.sort((a, b) => b.data.startDate.getTime() - a.data.startDate.getTime());
}

/** An event is over once its last day has passed. */
export function hasFinished(event: CollectionEntry<"events">) {
  const end = event.data.endDate ?? event.data.startDate;
  return end.getTime() < Date.now();
}

/** Events split into the three groups the site presents them in. */
export async function getEventGroups() {
  const events = await getEvents();
  const upcoming = events
    .filter((e) => !hasFinished(e) && e.data.kind !== "regional")
    .sort((a, b) => a.data.startDate.getTime() - b.data.startDate.getTime());

  const past = events.filter((e) => hasFinished(e) && e.data.kind !== "regional");

  return {
    /** The next world cup — the thing the front page leads with. */
    next: upcoming[0],
    /**
     * What the hero shows. Between one cup finishing and the next being
     * announced there is no upcoming event, and the front page still needs to
     * open with something — so it falls back to the most recent cup.
     */
    featured: upcoming[0] ?? past[0],
    upcoming,
    past,
    regional: events.filter((e) => e.data.kind === "regional"),
  };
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
