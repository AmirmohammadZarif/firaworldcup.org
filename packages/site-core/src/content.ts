import { getCollection, type CollectionEntry } from "astro:content";

/**
 * Content queries shared by every site.
 *
 * Drafts are filtered here rather than in each route, so an unfinished entry
 * cannot leak onto one page because a route forgot to check. Anything that
 * depends on a site's own taxonomy — categories, leagues — stays in that
 * site's own lib.
 */

const published = <T extends { data: { draft?: boolean } }>(entries: T[]) =>
  entries.filter((entry) => !entry.data.draft);

export async function getNews() {
  const entries = published(await getCollection("news"));
  return entries.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** The four categories, in presentation order. */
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

/**
 * News filed under a category.
 *
 * `categories` is a global-site field — a national committee's news is not
 * filed by category — so it is read defensively rather than assumed present.
 */
export async function getNewsForCategory(category: string) {
  const entries = await getNews();
  return entries.filter((entry) => (entry.data.categories ?? []).includes(category as never));
}

/** News that names a specific league. */
export async function getNewsForLeague(leagueId: string) {
  const entries = await getNews();
  return entries.filter((entry) =>
    (entry.data.leagues ?? []).some((ref: { id: string }) => ref.id === leagueId),
  );
}

/**
 * One person often sits on several bodies — a vice president who also chairs
 * a category, a secretary who co-chairs a league — and each seat is its own
 * entry. A portrait uploaded for one seat belongs to the person, so an entry
 * without a photo borrows one from another entry with the same name. Names
 * are compared without titles, case or punctuation: "Prof. Jacky Baltes" and
 * "Jacky Baltes" are the same person.
 */
const personKey = (name: string) =>
  name
    .replace(/^(Prof\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, "")
    .toLowerCase()
    .replace(/[^\p{L}]+/gu, "");

function withSharedPortraits<T extends { data: { name: string; photo?: string; photoAlt?: string } }>(
  entries: T[],
): T[] {
  const portraits = new Map<string, string>();
  for (const entry of entries) {
    const key = personKey(entry.data.name);
    if (entry.data.photo && !portraits.has(key)) portraits.set(key, entry.data.photo);
  }
  return entries.map((entry) => {
    if (entry.data.photo) return entry;
    const photo = portraits.get(personKey(entry.data.name));
    return photo ? { ...entry, data: { ...entry.data, photo, photoAlt: entry.data.name } } : entry;
  });
}

/**
 * Committee members, grouped by the body they sit on.
 *
 * Returns groups rather than a flat list because that is the only shape the
 * page wants, and deriving it in the route means every site that renders
 * people re-derives it the same way.
 */
export async function getPeopleGroups() {
  const entries = withSharedPortraits(published(await getCollection("people")));
  const sorted = entries.sort(
    (a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name),
  );

  const groups = new Map<string, typeof sorted>();
  for (const person of sorted) {
    const key = person.data.group;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(person);
  }
  return groups;
}

/**
 * Whether this site lists any people. A country site may have no people
 * collection at all, and asking Astro for one it does not have logs a
 * warning for every page that asks. The organization route makes the same
 * check before it is injected.
 */
const HAS_PEOPLE = Object.keys(import.meta.glob("/src/content/people/*.md")).length > 0;

/** Whether this site lists committee members at all (and so has /organization). */
export const hasPeople = () => HAS_PEOPLE;

/** The chair, co-chairs and technical committee of one league. */
export async function getLeagueCommittee(leagueId: string) {
  if (!HAS_PEOPLE) return [];
  const entries = withSharedPortraits(published(await getCollection("people")));
  return entries
    .filter((person) => person.data.league === leagueId)
    .sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name));
}

/**
 * The category's general chairs: the people who oversee every league in it,
 * shown on each of those leagues' pages.
 */
export async function getCategoryChairs(categoryId: string) {
  if (!HAS_PEOPLE) return [];
  const entries = withSharedPortraits(published(await getCollection("people")));
  return entries
    .filter((person) => person.data.group === "general-chairs" && person.data.category === categoryId)
    .sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name));
}

/** One league at one RoboWorld Cup edition, on AVIS Events. */
export interface AvisDivision {
  /** "U14", "Kid Size"; empty when the league ran as a single division. */
  division: string;
  url: string;
  rules?: string;
}

export interface AvisEdition {
  year: number;
  title: string;
  url: string;
  divisions: AvisDivision[];
}

/**
 * src/data/avis-editions.json, written by the global site's sync-avis script.
 * Optional: a site without it simply shows no editions.
 */
const AVIS = Object.values(
  import.meta.glob<{ editions: (Omit<AvisEdition, "divisions"> & { leagues: Record<string, AvisDivision[]> })[] }>(
    "/src/data/avis-editions.json",
    { eager: true, import: "default" },
  ),
)[0];

/** The editions a league was played at, newest first, with a link per division. */
export function getLeagueEditions(leagueId: string): AvisEdition[] {
  return (AVIS?.editions ?? [])
    .filter((edition) => edition.leagues[leagueId]?.length)
    .map(({ leagues, ...edition }) => ({ ...edition, divisions: leagues[leagueId] }));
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
  const regional = events.filter((e) => e.data.kind === "regional");

  /*
   * What the hero shows.
   *
   * A world cup outranks a regional event, so the global site still leads with
   * the cup. But a national committee only ever runs regional events — its own
   * competition is the headline — and preferring world cups without falling
   * back left those sites with no hero at all.
   *
   * Between one cup finishing and the next being announced there is nothing
   * upcoming either, so the last resort is the most recent event of any kind.
   */
  const soonest = [...events]
    .filter((e) => !hasFinished(e))
    .sort((a, b) => a.data.startDate.getTime() - b.data.startDate.getTime());

  const featured = upcoming[0] ?? soonest[0] ?? past[0] ?? events[0];

  return {
    /** The next headline event, where there is one still to come. */
    next: upcoming[0] ?? soonest[0],
    featured,
    upcoming,
    past,
    regional,
  };
}
