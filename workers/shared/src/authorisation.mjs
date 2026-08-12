import { parse as parseYaml } from "yaml";

/**
 * Who may publish what.
 *
 * Two tiers, matching how the federation actually works:
 *
 *   HQ              — news and events for the whole federation
 *   Category admin  — results and teams, for the leagues in their own
 *                     category only
 *
 * HQ membership is configuration (a Worker secret). Category admins are
 * content: the id lives in `admin.telegram_id` in that category's own file, so
 * handing a category over to a new person is an edit in the CMS rather than a
 * redeploy.
 */

export const HQ_COLLECTIONS = ["news", "events"];
export const CATEGORY_COLLECTIONS = ["results", "teams"];

const CATEGORY_IDS = ["challenge", "air", "sports", "youth"];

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
 * Map each category to the Telegram id allowed to post for it.
 *
 * Read from the repository rather than from the built site: the ids are
 * contact details for a handful of volunteers and do not belong in a public
 * JSON file. Results are cached briefly — a webhook can arrive in bursts, and
 * four file reads per message would be wasteful.
 */
export class CategoryAdmins {
  constructor(repo, { ttlMs = 60_000 } = {}) {
    this.repo = repo;
    this.ttlMs = ttlMs;
    this.cache = null;
    this.loadedAt = 0;
  }

  async load() {
    if (this.cache && Date.now() - this.loadedAt < this.ttlMs) return this.cache;

    const entries = await Promise.all(
      CATEGORY_IDS.map(async (category) => {
        const text = await this.repo.readFile(
          `sites/global/src/content/categories/${category}.md`,
        );
        const id = readFrontmatter(text)?.admin?.telegram_id;
        return [category, Number.isInteger(id) ? id : null];
      }),
    );

    this.cache = new Map(entries);
    this.loadedAt = Date.now();
    return this.cache;
  }

  /** The categories a given Telegram user administers. */
  async categoriesFor(telegramId) {
    const admins = await this.load();
    return [...admins.entries()]
      .filter(([, id]) => id !== null && id === telegramId)
      .map(([category]) => category);
  }
}

/**
 * The category a league is played under.
 *
 * Results and teams belong to a league, but permission is held at the category
 * level — so posting HuroCup results means resolving HuroCup to Sports and
 * checking the sender against that. Returns null when the league does not
 * exist, which is how a mistyped name is caught before anything is committed.
 */
export async function leagueCategory(repo, leagueId) {
  if (!/^[a-z0-9-]+$/.test(leagueId ?? "")) return null;

  const text = await repo.readFile(`sites/global/src/content/leagues/${leagueId}.md`);
  const category = readFrontmatter(text)?.category;
  return CATEGORY_IDS.includes(category) ? category : null;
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
 * @returns {{allowed: boolean, reason?: string, category?: string}}
 */
export function authorise({ collection, isHq, adminCategories, requestedCategory }) {
  if (isHq) {
    if (HQ_COLLECTIONS.includes(collection) || CATEGORY_COLLECTIONS.includes(collection)) {
      return { allowed: true, category: requestedCategory };
    }
    return { allowed: false, reason: `Unknown content type "${collection}".` };
  }

  if (!adminCategories?.length) {
    return { allowed: false, reason: "You are not on the list of people who can post." };
  }

  if (!CATEGORY_COLLECTIONS.includes(collection)) {
    return {
      allowed: false,
      reason: `Category admins can post ${CATEGORY_COLLECTIONS.join(" and ")}, not ${collection}.`,
    };
  }

  // With one category there is nothing to disambiguate; with several the
  // sender has to say which, or the entry could land under the wrong one.
  const category =
    requestedCategory ?? (adminCategories.length === 1 ? adminCategories[0] : null);

  if (!category) {
    return {
      allowed: false,
      reason: `Say which category: you administer ${adminCategories.join(", ")}.`,
    };
  }

  if (!adminCategories.includes(category)) {
    return { allowed: false, reason: `You do not administer the ${category} category.` };
  }

  return { allowed: true, category };
}
