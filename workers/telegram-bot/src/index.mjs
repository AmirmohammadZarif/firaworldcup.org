import { GitHubRepo } from "@fira/worker-shared/github";
import {
  CategoryAdmins,
  authorise,
  leagueCategory,
  parseIdList,
} from "@fira/worker-shared/authorisation";
import {
  datedSlug,
  splitTitleAndBody,
  summarise,
  toMarkdownFile,
} from "@fira/worker-shared/markdown";

/**
 * Telegram intake.
 *
 * A message from someone on the allowlist becomes a content file committed to
 * main, and the site rebuilds. HQ posts news and events; a category admin
 * posts results and teams for the leagues inside their own category.
 *
 * Writing to the repository is a side effect nobody can take back by deleting
 * a chat message, so nothing here trusts the payload: the request must carry
 * the webhook secret, and the sender must be on a list this Worker resolves
 * itself rather than one the message claims membership of.
 */

/** How a sender picks a collection. Plain text with no command means news. */
const COMMANDS = {
  "/news": "news",
  "/event": "events",
  "/result": "results",
  "/team": "teams",
};

const HELP = [
  "Send a message and the first line becomes the headline.",
  "",
  "  /news       an announcement (default)",
  "  /event      an event",
  "  /result     results — name the league: /result hurocup",
  "  /team       a team",
  "",
  "Attach a photo and it becomes the cover image.",
].join("\n");

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST") {
      return new Response("This endpoint is a Telegram webhook.", { status: 405 });
    }

    // Anyone can find a Worker URL. Without this check they could post as the
    // bot, and every message would look genuine from here on.
    const presented = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (!env.TELEGRAM_WEBHOOK_SECRET || !timingSafeEqual(presented, env.TELEGRAM_WEBHOOK_SECRET)) {
      return new Response("Forbidden", { status: 403 });
    }

    let update;
    try {
      update = await request.json();
    } catch {
      return ok();
    }

    // Telegram retries any non-2xx, so failures are reported into the chat and
    // the webhook itself still answers 200 — otherwise one malformed message
    // would be redelivered indefinitely.
    ctx.waitUntil(handleUpdate(update, env).catch((error) => console.error(error)));
    return ok();
  },
};

const ok = () => new Response("ok");

async function handleUpdate(update, env) {
  const message = update.message ?? update.channel_post;
  if (!message) return;

  const chatId = message.chat?.id;
  const senderId = message.from?.id;
  if (!chatId || !senderId) return;

  const text = (message.text ?? message.caption ?? "").trim();

  if (/^\/(start|help)\b/.test(text)) {
    await reply(env, chatId, HELP);
    return;
  }

  const repo = new GitHubRepo({
    token: env.GITHUB_TOKEN,
    repo: env.GITHUB_REPO,
    branch: env.GITHUB_BRANCH || "main",
    authorName: "FIRA Telegram bot",
    authorEmail: env.COMMIT_EMAIL || "bot@firaworldcup.org",
  });

  const { collection, league, rest } = parseCommand(text);
  const isHq = parseIdList(env.HQ_TELEGRAM_IDS).has(senderId);
  const adminCategories = await new CategoryAdmins(repo).categoriesFor(senderId);

  // Results and teams belong to a league, but permission lives on the
  // category, so the named league has to be resolved before it can be checked.
  let requestedCategory = null;
  if (["results", "teams"].includes(collection)) {
    if (!league) {
      await reply(env, chatId, `Name the league, for example: ${text.split(/\s/)[0]} hurocup`);
      return;
    }
    requestedCategory = await leagueCategory(repo, league);
    if (!requestedCategory) {
      await reply(env, chatId, `There is no league called “${league}”.`);
      return;
    }
  }

  const verdict = authorise({ collection, isHq, adminCategories, requestedCategory });
  if (!verdict.allowed) {
    await reply(env, chatId, verdict.reason);
    return;
  }

  const { title, body } = splitTitleAndBody(rest);
  if (!title) {
    await reply(env, chatId, "The first line is used as the headline, and it was empty.");
    return;
  }

  try {
    const result = await publish({
      env,
      repo,
      collection,
      league,
      title,
      body,
      message,
      author: displayName(message.from),
    });
    await reply(env, chatId, result);
  } catch (error) {
    console.error(error);
    // The underlying message can quote repository contents, so it is logged
    // rather than sent to the chat.
    await reply(env, chatId, "Could not save that — it has been logged for the site admins.");
  }
}

/** Pull a leading command and, for results and teams, the league it names. */
export function parseCommand(text) {
  const match = /^(\/[a-z]+)(?:@\S+)?\s*/i.exec(text ?? "");
  if (!match) return { collection: "news", league: null, rest: (text ?? "").trim() };

  const collection = COMMANDS[match[1].toLowerCase()];
  let rest = text.slice(match[0].length).trim();

  if (!collection) {
    return { collection: match[1].toLowerCase().slice(1), league: null, rest };
  }

  // `/result hurocup Final standings` — the first word is the league slug for
  // the collections that need one. Only taken where a league is expected, so a
  // news headline is never mistaken for one.
  let league = null;
  if (["results", "teams"].includes(collection)) {
    const leagueMatch = /^([a-z0-9][a-z0-9-]*)\s*/.exec(rest);
    if (leagueMatch) {
      league = leagueMatch[1].toLowerCase();
      rest = rest.slice(leagueMatch[0].length).trim();
    }
  }

  return { collection, league, rest };
}

async function publish({ env, repo, collection, league, title, body, message, author }) {
  const now = new Date();
  const slug = datedSlug(title, now, `telegram-${message.message_id}`);
  const path = `sites/global/src/content/${collection}/${slug}.md`;

  if (await repo.exists(path)) {
    return `An entry called “${slug}” already exists. Change the first line and send it again.`;
  }

  const files = [];
  let cover;

  const photo = largestPhoto(message.photo);
  if (photo) {
    const image = await downloadTelegramFile(env, photo.file_id);
    if (image) {
      const name = `${slug}${image.extension}`;
      files.push({ path: `sites/global/public/uploads/${name}`, content: image.bytes });
      cover = `/uploads/${name}`;
    }
  }

  const frontmatter = buildFrontmatter({ collection, league, title, body, now, cover, author });
  files.push({ path, content: toMarkdownFile(frontmatter, body) });

  const { url } = await repo.commitFiles({
    files,
    message: `${collection}: ${title}\n\nPosted via Telegram by ${author}.`,
  });

  return [
    `Saved as ${collection}/${slug}.`,
    "The site rebuilds in about a minute.",
    url,
  ].join("\n");
}

/**
 * Build frontmatter that satisfies the collection's schema.
 *
 * These have to match src/content.config.ts. An entry that fails validation
 * does not just fail itself — it stops the whole site from building.
 */
export function buildFrontmatter({ collection, league, title, body, now, cover, author }) {
  const source = { origin: "telegram", author };

  if (collection === "news") {
    return {
      title,
      date: now.toISOString().replace(/\.\d+Z$/, ""),
      draft: false,
      summary: summarise(body) || undefined,
      cover,
      source,
    };
  }

  if (collection === "events") {
    return {
      title,
      // Nothing in a chat message says when the event is, so it is dated today
      // and left as a draft for someone to complete in the editor.
      startDate: now.toISOString().slice(0, 10),
      kind: "regional",
      poster: cover,
      summary: summarise(body) || undefined,
      draft: true,
      source,
    };
  }

  if (collection === "results") {
    return {
      title,
      league,
      // No `event`: a chat message names a league and a date, not an event
      // entry, so the schema leaves the reference optional and someone links
      // it in the editor. Marking it a draft keeps it off the site until then
      // — but note that draft entries are still schema-validated, so a missing
      // required field here would break the build for the whole site.
      date: now.toISOString().slice(0, 10),
      draft: true,
      source,
    };
  }

  // teams
  return {
    name: title,
    logo: cover,
    leagues: league ? [league] : [],
    draft: true,
    source,
  };
}

/** Telegram sends several sizes; take the largest. */
function largestPhoto(photos) {
  if (!Array.isArray(photos) || photos.length === 0) return null;
  return photos.reduce((biggest, p) => ((p.file_size ?? 0) > (biggest.file_size ?? 0) ? p : biggest));
}

async function downloadTelegramFile(env, fileId) {
  const lookup = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getFile?file_id=${encodeURIComponent(fileId)}`,
  );
  if (!lookup.ok) return null;

  const { result } = await lookup.json();
  if (!result?.file_path) return null;

  const download = await fetch(
    `https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${result.file_path}`,
  );
  if (!download.ok) return null;

  const extension = (result.file_path.match(/\.[a-z0-9]+$/i)?.[0] ?? ".jpg").toLowerCase();
  return { bytes: new Uint8Array(await download.arrayBuffer()), extension };
}

function displayName(from) {
  if (!from) return "unknown";
  const name = [from.first_name, from.last_name].filter(Boolean).join(" ");
  return from.username ? `${name || from.username} (@${from.username})` : name || String(from.id);
}

async function reply(env, chatId, text) {
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
  });
}

/**
 * Compare two secrets without leaking their contents through how long the
 * comparison takes.
 */
export function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  if (left.length !== right.length) return false;

  let difference = 0;
  for (let i = 0; i < left.length; i += 1) difference |= left[i] ^ right[i];
  return difference === 0;
}
