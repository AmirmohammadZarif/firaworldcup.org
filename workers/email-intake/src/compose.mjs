import { datedSlug, summarise, slugify, toMarkdownFile } from "@fira/worker-shared/markdown";

/**
 * Turning an email into a news entry, without touching the network.
 *
 * Everything here is pure so it can be tested off-line: the Worker in
 * index.mjs does the I/O (GitHub, the reply) and asks this module what to
 * write and what to say.
 */

export const CATEGORY_IDS = ["challenge", "air", "sports", "youth"];

/* ---- Routes ---------------------------------------------------------------
 *
 * One Worker serves every site. Which site an email is for is decided by the
 * address it was sent *to* — news@… for the global site, iran@… for the Iran
 * committee's — so a national committee gets its own intake address without
 * a second deployment.
 */

/** The default: everything goes to the global site. */
export const DEFAULT_ROUTES = {
  news: { site: "global", url: "https://firaworldcup.org", categories: true },
};

/** Parse the ROUTES variable (JSON), falling back to the default. */
export function parseRoutes(value) {
  if (!value) return DEFAULT_ROUTES;
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  const routes = {};
  for (const [local, route] of Object.entries(parsed)) {
    if (!/^[a-z0-9-]+$/.test(route?.site ?? "")) throw new Error(`ROUTES.${local}: site must be a folder name`);
    routes[local.toLowerCase()] = {
      site: route.site,
      url: String(route.url ?? "").replace(/\/$/, ""),
      categories: route.categories !== false,
    };
  }
  return routes;
}

/**
 * The route for a recipient. Matches the local part (`news` in
 * `news@intake.firaworldcup.org`), ignoring a `+tag`; anything unmatched goes
 * to the first route, so a typo in the address still reaches someone.
 */
export function routeFor(recipient, routes) {
  const local = String(recipient ?? "").toLowerCase().split("@")[0].split("+")[0];
  return routes[local] ?? Object.values(routes)[0];
}

/* ---- Subject ---------------------------------------------------------------
 *
 * Senders file a post by putting tags in square brackets at the start of the
 * subject, which every mail client can type and nobody has to learn twice:
 *
 *     [Sports] [HuroCup] Results from the 2026 RoboWorld Cup
 *     [Air, Autonomous Race] [review] Call for teams
 *
 * A tag is a category, a league, or one of the words below. Reply and
 * forward prefixes are dropped first, so forwarding an announcement works.
 */

const FLAGS = {
  draft: "draft",
  review: "review",
  help: "help",
};

export function parseSubject(subject) {
  let rest = String(subject ?? "")
    .replace(/\s+/g, " ")
    .trim();

  // "Re:", "Fwd:", "FW:", and the Persian forms some clients write.
  const prefix = /^(re|fwd?|fw|aw|wg|tr|پاسخ|ارسال)\s*:\s*/i;
  while (prefix.test(rest)) rest = rest.replace(prefix, "");

  const tags = [];
  let match;
  while ((match = /^\[([^\]]*)\]\s*/.exec(rest))) {
    tags.push(
      ...match[1]
        .split(/[,،]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    );
    rest = rest.slice(match[0].length);
  }

  const flags = new Set();
  const labels = [];
  for (const tag of tags) {
    const flag = FLAGS[tag.toLowerCase()];
    if (flag) flags.add(flag);
    else labels.push(tag);
  }

  const title = rest.trim();
  // A bare "help" subject asks for instructions, tagged or not.
  if (/^help\??$/i.test(title) && labels.length === 0) flags.add("help");

  return { title, labels, flags };
}

/**
 * Resolve tag labels against the site's real categories and leagues.
 *
 * Leagues are matched by id, and by the id a label would slugify to — so
 * "[HuroCup Junior]" finds `hurocup-junior` without the sender knowing the
 * file name. A label matching nothing is reported back rather than guessed:
 * a wrong league on a post is worse than none, and a reference to a league
 * that does not exist would fail the build for the whole site.
 */
export function resolveLabels(labels, { leagues = [], categories = true } = {}) {
  const leagueIds = new Set(leagues);
  const found = { categories: [], leagues: [], unknown: [] };

  for (const label of labels) {
    const slug = slugify(label, "");
    const category = slug.replace(/^fira-/, "");
    if (categories && CATEGORY_IDS.includes(category)) {
      if (!found.categories.includes(category)) found.categories.push(category);
    } else if (leagueIds.has(slug)) {
      if (!found.leagues.includes(slug)) found.leagues.push(slug);
    } else {
      found.unknown.push(label);
    }
  }
  return found;
}

/* ---- Body ----------------------------------------------------------------- */

/**
 * The article text.
 *
 * The plain-text part is preferred: the HTML alternative from a mail client is
 * a thicket of styling. HTML is used only when there is no text part, and is
 * reduced to Markdown that keeps what matters — paragraphs, links and lists.
 */
export function bodyText(email) {
  if (email.text?.trim()) return normalise(email.text);
  if (email.html?.trim()) return normalise(htmlToMarkdown(email.html));
  return "";
}

export function htmlToMarkdown(html) {
  return String(html)
    .replace(/<(script|style|head)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, text) => {
      const label = text.replace(/<[^>]+>/g, "").trim();
      return label && label !== href ? `[${label}](${href})` : href;
    })
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|ul|ol|tr|blockquote)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Tidy the body: drop a quoted reply chain and the signature.
 *
 * Someone forwarding a thread would otherwise publish its whole history, and
 * everyone's sign-off — phone numbers included — under the new headline.
 */
export function normalise(text) {
  const withoutQuote = String(text)
    .replace(/\r\n/g, "\n")
    .split(
      /\n-{2,}\s*(?:Original Message|Forwarded message)\s*-{2,}\n|\n_{10,}\n|\nOn .+ wrote:\n|\nFrom: .+\nSent: .+\n/i,
    )[0]
    // The standard signature delimiter, "-- " on a line of its own.
    .split(/\n-- ?\n/)[0];

  return withoutQuote
    .split("\n")
    .filter((line) => !/^\s*>/.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+$/gm, "")
    .trim();
}

/* ---- Images ---------------------------------------------------------------- */

export const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGES = 6;
/**
 * Below this, an image is a signature logo or a social icon, not a photo.
 * Mail clients attach those to every message, and one of them used to become
 * the post's cover.
 */
export const MIN_IMAGE_BYTES = 15 * 1024;

/** Which attachments to publish, and which were skipped and why. */
export function pickImages(attachments = []) {
  const images = [];
  const skipped = [];
  for (const attachment of attachments) {
    const type = (attachment.mimeType ?? "").toLowerCase();
    if (!attachment.content || !IMAGE_TYPES.has(type)) continue;
    const size = attachment.content.byteLength ?? attachment.content.length ?? 0;
    const name = attachment.filename || "an image";
    if (size < MIN_IMAGE_BYTES) continue; // a logo: skipped silently
    if (size > MAX_IMAGE_BYTES) {
      skipped.push(`${name} is over 8 MB`);
      continue;
    }
    if (images.length >= MAX_IMAGES) {
      skipped.push(`${name} — only the first ${MAX_IMAGES} images are used`);
      continue;
    }
    images.push(attachment);
  }
  return { images, skipped };
}

export function extensionFor(attachment) {
  const fromName = (attachment.filename ?? "").match(/\.(jpe?g|png|webp|gif)$/i)?.[0];
  if (fromName) return fromName.toLowerCase().replace(".jpeg", ".jpg");
  return (
    { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" }[
      (attachment.mimeType ?? "").toLowerCase()
    ] ?? ".jpg"
  );
}

/* ---- The entry ------------------------------------------------------------ */

/**
 * Everything one email writes: the Markdown entry and its images, as one set
 * of files for a single commit.
 *
 * The first image is the cover; the rest are added to the end of the article
 * as a gallery. (They used to be uploaded and then referenced by nothing.)
 */
export function buildEntry({ route, slug, title, body, date, images, filed, draft, sender, existing }) {
  const files = [];
  const urls = images.map((image, index) => {
    const name = `${slug}${index === 0 ? "" : `-${index + 1}`}${extensionFor(image)}`;
    files.push({ path: `sites/${route.site}/public/uploads/${name}`, content: new Uint8Array(image.content) });
    return `/uploads/${name}`;
  });

  const [cover = existing?.cover, ...gallery] = urls;
  const fullBody = [body, ...gallery.map((url) => `![](${url})`)].filter(Boolean).join("\n\n");

  const frontmatter = {
    title,
    // An update keeps the original date, so a correction does not jump the
    // post back to the top of the news list.
    date: existing?.date ?? date.toISOString().replace(/\.\d+Z$/, ""),
    draft,
    summary: summarise(body) || undefined,
    cover,
    // Kept from an earlier version if an editor wrote one; never invented —
    // a made-up description is worse for a blind reader than none.
    coverAlt: cover ? existing?.coverAlt : undefined,
    ...(route.categories ? { categories: filed.categories } : {}),
    leagues: filed.leagues,
    source: { origin: "email", author: sender },
  };

  files.push({
    path: `sites/${route.site}/src/content/news/${slug}.md`,
    content: toMarkdownFile(frontmatter, fullBody),
  });
  return files;
}

/**
 * The file name for a post, and whether it updates an earlier one.
 *
 * Sending the same subject again on the same day from the same address
 * replaces that post — the natural way to fix a typo by email. The same
 * subject from someone else gets a new name instead of overwriting a
 * colleague's post. The title must match exactly, not just the file name:
 * Persian headlines all reduce to the same fallback name, and two different
 * posts must not be mistaken for one.
 *
 * @param {(slug: string) => Promise<object|null>} lookup  frontmatter of an existing entry
 */
export async function chooseSlug({ title, date, sender }, lookup) {
  const base = datedSlug(title, date, "email-entry");
  for (let n = 1; n <= 9; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const existing = await lookup(slug);
    if (!existing) return { slug, existing: null };
    if (existing.source?.origin === "email" && existing.source?.author === sender && existing.title === title) {
      return { slug, existing };
    }
  }
  throw new Error(`too many posts named ${base}`);
}

/* ---- Replies --------------------------------------------------------------- */

export const HELP_TEXT = `How to post news to the FIRA website by email

Send an email to this address:

  Subject  → the headline
  Body     → the article (plain text; links work)
  Images   → the first is the cover; any others are added at the end.
             Posters are shown whole, never cropped.

File it under categories and leagues with tags at the start of the subject:

  [Sports] [HuroCup] Results from the 2026 RoboWorld Cup

Categories: Challenge, Air, Sports, Youth. Leagues by name, e.g. [Autonomous Cars].

Other tags:
  [draft]   save it without publishing; finish it in the site editor
  [review]  send it to HQ to check before it goes live

To correct a post, send it again with the same subject on the same day:
it replaces the earlier one.

Quoted replies and anything after a "-- " signature line are left out.`;

/** The confirmation sent back to the sender. */
export function replyText({ outcome, route, slug, title, filed, warnings = [], pullUrl, updated }) {
  const page = `${route.url}/news/${slug}/`;
  const editor = `${route.url}/admin/#/collections/news/entries/${slug}`;
  const filedLine = [...filed.categories, ...filed.leagues].join(", ");

  const lines = [];
  if (outcome === "published") {
    lines.push(
      `${updated ? "Updated" : "Published"}: ${title}`,
      "",
      `It will be live in about two minutes at:`,
      page,
    );
  } else if (outcome === "draft") {
    lines.push(
      `Saved as a draft: ${title}`,
      "",
      "It is not on the site yet. Finish and publish it in the editor:",
      editor,
    );
  } else if (outcome === "review") {
    lines.push(
      `Sent for review: ${title}`,
      "",
      "HQ will check it and publish it. A preview of the page appears on the",
      "review link below within a few minutes:",
      pullUrl,
    );
  }

  lines.push("");
  lines.push(filedLine ? `Filed under: ${filedLine}` : "Not filed under any category or league.");
  if (outcome === "published") {
    lines.push("", "To correct it, send it again with the same subject today, or edit it at:", editor);
  }
  if (warnings.length) {
    lines.push("", "Please note:", ...warnings.map((w) => `  • ${w}`));
  }
  lines.push("", "—", "Reply with the subject “help” for instructions.");
  return lines.join("\n");
}
