import { parse as parseYaml } from "yaml";

/**
 * Who may publish what.
 *
 * Two tiers, matching how the federation actually works:
 *
 *   HQ            — news and events for the whole federation
 *   League admin  — results and teams, for their own league only
 *
 * HQ membership is configuration (a Worker secret). League admins are content:
 * the id lives in `admin.telegram_id` in that league's own file, so handing a
 * league over to a new person is an edit in the CMS rather than a redeploy.
 */

export const HQ_COLLECTIONS = ["news", "events"];
export const LEAGUE_COLLECTIONS = ["results", "teams"];

const LEAGUE_IDS = ["challenge", "air", "sports", "youth", "simulation"];

/** Parse the YAML frontmatter of a content file. */
export function readFrontmatter(markdown) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown ?? "");
  if (!match) return null;
  try {
    return parseYaml(match[1]);
  } catch {
    return null;
  }
}

/**
 * Map each league to the Telegram id allowed to post for it.
 *
 * Read from the repository rather than from the built site: the ids are
 * contact details for a handful of volunteers and do not belong in a public
 * JSON file. Results are cached briefly — a webhook can arrive in bursts, and
 * five file reads per message would be wasteful.
 */
export class LeagueAdmins {
  constructor(repo, { ttlMs = 60_000 } = {}) {
    this.repo = repo;
    this.ttlMs = ttlMs;
    this.cache = null;
    this.loadedAt = 0;
  }

  async load() {
    if (this.cache && Date.now() - this.loadedAt < this.ttlMs) return this.cache;

    const entries = await Promise.all(
      LEAGUE_IDS.map(async (league) => {
        const text = await this.repo.readFile(
          `sites/global/src/content/leagues/${league}.md`,
        );
        const id = readFrontmatter(text)?.admin?.telegram_id;
        return [league, Number.isInteger(id) ? id : null];
      }),
    );

    this.cache = new Map(entries);
    this.loadedAt = Date.now();
    return this.cache;
  }

  /** The leagues a given Telegram user administers. */
  async leaguesFor(telegramId) {
    const admins = await this.load();
    return [...admins.entries()]
      .filter(([, id]) => id !== null && id === telegramId)
      .map(([league]) => league);
  }
}

/** Parse a comma-separated list of numeric ids from a secret. */
export function parseIdList(value) {
  return new Set(
    String(value ?? "")
      .split(/[,\s]+/)
      .map((part) => Number.parseInt(part, 10))
      .filter(Number.isInteger),
  );
}

/**
 * Decide whether a sender may write to a collection.
 *
 * Returns a plain verdict rather than throwing, so the caller can report the
 * reason back to the sender — silence looks identical to the bot being broken.
 *
 * @returns {{allowed: boolean, reason?: string, league?: string}}
 */
export function authorise({ collection, isHq, adminLeagues, requestedLeague }) {
  if (isHq) {
    if (HQ_COLLECTIONS.includes(collection) || LEAGUE_COLLECTIONS.includes(collection)) {
      return { allowed: true, league: requestedLeague };
    }
    return { allowed: false, reason: `Unknown content type "${collection}".` };
  }

  if (!adminLeagues?.length) {
    return { allowed: false, reason: "You are not on the list of people who can post." };
  }

  if (!LEAGUE_COLLECTIONS.includes(collection)) {
    return {
      allowed: false,
      reason: `League admins can post ${LEAGUE_COLLECTIONS.join(" and ")}, not ${collection}.`,
    };
  }

  // With one league there is nothing to disambiguate; with several the sender
  // has to say which, or the entry could land under the wrong one.
  const league = requestedLeague ?? (adminLeagues.length === 1 ? adminLeagues[0] : null);

  if (!league) {
    return {
      allowed: false,
      reason: `Say which league: you administer ${adminLeagues.join(", ")}.`,
    };
  }

  if (!adminLeagues.includes(league)) {
    return { allowed: false, reason: `You do not administer the ${league} league.` };
  }

  return { allowed: true, league };
}
