#!/usr/bin/env node
/**
 * One-off migration: firaworldcup.org (WordPress + Divi) -> Markdown content
 * collections for the Astro rebuild.
 *
 * Usage:
 *   node tools/wp-export/export.mjs [--no-cache] [--skip-media] [--dry-run]
 *
 * The script is idempotent: re-running it overwrites the generated Markdown
 * but leaves already-downloaded media in place, so it is safe to iterate on
 * the conversion rules and run it again.
 */

import { mkdir, writeFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

import { WpClient } from "./lib/wp.mjs";
import { stripBuilderShortcodes, decodeEntities } from "./lib/clean.mjs";
import { htmlToMarkdown, toMarkdownFile } from "./lib/markdown.mjs";
import { MediaLibrary } from "./lib/media.mjs";
import { createLinkRewriter } from "./lib/links.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../..");

const CONFIG = {
  baseUrl: "https://firaworldcup.org",
  site: join(REPO_ROOT, "sites/global"),
  cacheDir: join(HERE, ".cache"),
};

/**
 * WordPress categories that correspond to a FIRA league. Posts in these
 * categories get a `league` field so league pages can list their own news;
 * everything else is plain news with topic tags.
 */
const LEAGUE_BY_CATEGORY = {
  "fira-air": "air",
  "fira-challenges": "challenge",
  "fira-sports": "sports",
  "fira-youth": "youth",
  "fira-simulation": "simulation",
};

const args = new Set(process.argv.slice(2));
const OPTS = {
  useCache: !args.has("--no-cache"),
  skipMedia: args.has("--skip-media"),
  dryRun: args.has("--dry-run"),
};

const log = (...m) => console.log(...m);
const warn = (...m) => console.warn("  !", ...m);

/** Turn a WordPress slug into a stable, filesystem-safe filename. */
function safeSlug(slug, fallbackId) {
  const cleaned = (slug || "")
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return cleaned || `item-${fallbackId}`;
}

async function writeOut(path, contents) {
  if (OPTS.dryRun) return;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, contents, "utf8");
}

async function main() {
  log(`\nFIRA WordPress export`);
  log(`  source : ${CONFIG.baseUrl}`);
  log(`  target : ${CONFIG.site}`);
  log(`  cache  : ${OPTS.useCache ? "enabled" : "bypassed"}${OPTS.dryRun ? "  (dry run)" : ""}\n`);

  const wp = new WpClient({
    baseUrl: CONFIG.baseUrl,
    cacheDir: CONFIG.cacheDir,
    useCache: OPTS.useCache,
  });

  log("Fetching content from the REST API…");
  const [categories, tags, posts, pages, media] = await Promise.all([
    wp.collection("categories"),
    wp.collection("tags"),
    wp.collection("posts", { params: { status: "publish" } }),
    wp.collection("pages", { params: { status: "publish" } }),
    wp.collection("media"),
  ]);
  log(`  ${posts.length} posts · ${pages.length} pages · ${media.length} media · ${categories.length} categories\n`);

  const catSlug = new Map(categories.map((c) => [c.id, c.slug]));
  const tagName = new Map(tags.map((t) => [t.id, decodeEntities(t.name)]));
  const library = new MediaLibrary(media, join(CONFIG.site, "public/uploads"));

  const report = { news: 0, pages: 0, leftovers: new Map(), empty: [], adopted: 0 };

  // Files are buffered rather than written immediately: the orphan-asset pass
  // below needs to see every converted body before any of them land on disk.
  const pending = [];

  const noteLeftovers = (where, leftovers) => {
    for (const code of leftovers) {
      if (!report.leftovers.has(code)) report.leftovers.set(code, []);
      report.leftovers.get(code).push(where);
    }
  };

  // ---- Posts -> src/content/news ------------------------------------------
  log("Converting posts → news/");
  for (const post of posts) {
    const slug = safeSlug(post.slug, post.id);
    const { html, leftovers } = stripBuilderShortcodes(post.content?.rendered);
    noteLeftovers(`news/${slug}`, leftovers);

    const body = library.rewriteUrls(htmlToMarkdown(html));
    if (!body.trim()) report.empty.push(`news/${slug}`);

    const slugs = (post.categories || []).map((id) => catSlug.get(id)).filter(Boolean);
    // A post can sit in more than one league — e.g. the simulation events are
    // filed under both Challenge and Simulation — so this stays a list.
    const leagues = [...new Set(slugs.map((s) => LEAGUE_BY_CATEGORY[s]).filter(Boolean))];
    const topics = slugs.filter((s) => !LEAGUE_BY_CATEGORY[s] && s !== "uncategorized");

    const cover = library.byAttachmentId(post.featured_media);
    // The stored excerpt carries the same Divi scaffolding as the body, so it
    // has to go through the stripper before being flattened to plain text.
    const excerpt = decodeEntities(
      stripBuilderShortcodes(post.excerpt?.rendered).html
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " "),
    ).replace(/\s*\[?…\]?$/, "").trim();

    const frontmatter = {
      title: decodeEntities(post.title?.rendered) || `Untitled ${post.id}`,
      date: post.date,
      draft: false,
      summary: excerpt || undefined,
      cover: cover?.localPath,
      coverAlt: cover?.alt || undefined,
      leagues,
      topics,
      tags: (post.tags || []).map((id) => tagName.get(id)).filter(Boolean),
      source: {
        origin: "wordpress",
        id: post.id,
        url: post.link,
      },
    };

    pending.push({ path: join(CONFIG.site, "src/content/news", `${slug}.md`), frontmatter, body });
    report.news += 1;
  }
  log(`  converted ${report.news} news entries`);

  // ---- Pages -> src/content/pages -----------------------------------------
  log("Converting pages → pages/");
  const pageById = new Map(pages.map((p) => [p.id, p]));
  for (const page of pages) {
    const slug = safeSlug(page.slug, page.id);
    const { html, leftovers } = stripBuilderShortcodes(page.content?.rendered);
    noteLeftovers(`pages/${slug}`, leftovers);

    const body = library.rewriteUrls(htmlToMarkdown(html));
    if (!body.trim()) report.empty.push(`pages/${slug}`);

    const parent = page.parent ? pageById.get(page.parent) : null;
    const cover = library.byAttachmentId(page.featured_media);

    const frontmatter = {
      title: decodeEntities(page.title?.rendered) || `Untitled ${page.id}`,
      slug,
      parent: parent ? safeSlug(parent.slug, parent.id) : undefined,
      order: page.menu_order || undefined,
      cover: cover?.localPath,
      draft: false,
      source: {
        origin: "wordpress",
        id: page.id,
        url: page.link,
      },
    };

    pending.push({ path: join(CONFIG.site, "src/content/pages", `${slug}.md`), frontmatter, body });
    report.pages += 1;
  }
  log(`  converted ${report.pages} pages`);

  // ---- Orphan assets -------------------------------------------------------
  // Anything still pointing at wp-content/ was never registered as a media
  // attachment (the old site's photo galleries are the main case). Adopt those
  // URLs into the library so they get downloaded and rewritten like the rest.
  const ORPHAN_ASSET = /https?:\/\/(?:www\.)?firaworldcup\.org\/wp-content\/[^\s)"'<>\]]+/g;
  const orphans = new Set();
  for (const file of pending) {
    for (const url of String(file.body).match(ORPHAN_ASSET) || []) orphans.add(url);
  }
  if (orphans.size) {
    for (const url of orphans) library.adopt(url);
    report.adopted = orphans.size;
    log(`  adopted ${orphans.size} asset(s) referenced outside the media library`);
    for (const file of pending) file.body = library.rewriteUrls(file.body);
  }

  // ---- Internal links ------------------------------------------------------
  const linker = createLinkRewriter({
    pageSlugs: new Set(pages.map((p) => safeSlug(p.slug, p.id))),
    postSlugs: new Set(posts.map((p) => safeSlug(p.slug, p.id))),
    leagueByCategory: LEAGUE_BY_CATEGORY,
  });
  for (const file of pending) {
    file.body = linker.rewrite(file.body, file.path.split("/src/content/")[1]);
  }
  report.unresolvedLinks = linker.unresolved;

  for (const file of pending) {
    await writeOut(file.path, toMarkdownFile(file.frontmatter, file.body));
  }
  log(`  wrote ${pending.length} Markdown files`);

  // ---- Media ---------------------------------------------------------------
  if (OPTS.skipMedia || OPTS.dryRun) {
    log("\nSkipping media download.");
  } else {
    log(`\nDownloading media…`);
    const { downloaded, failed } = await library.downloadAll();
    log(`  ${library.total} unique file(s): ${downloaded} fetched, ${library.total - downloaded - failed.length} already on disk`);
    if (failed.length) {
      warn(`${failed.length} download(s) failed:`);
      for (const f of failed.slice(0, 10)) warn(`    ${f.url} — ${f.reason}`);
    }
  }

  // ---- Report --------------------------------------------------------------
  log("\n" + "─".repeat(60));
  log("Migration report");
  log("─".repeat(60));
  log(`  news:  ${report.news}`);
  log(`  pages: ${report.pages}`);

  if (report.empty.length) {
    log(`\n  Empty after conversion (${report.empty.length}) — these were pure`);
    log(`  page-builder layouts and need to be rebuilt by hand:`);
    for (const item of report.empty) log(`    · ${item}`);
  }

  if (report.unresolvedLinks?.size) {
    log(`\n  Links to the old site that could not be mapped (${report.unresolvedLinks.size}).`);
    log(`  These were already broken on WordPress or point outside the export:`);
    for (const [url, where] of [...report.unresolvedLinks].slice(0, 12)) {
      log(`    · ${url}  (${[...where][0]})`);
    }
    if (report.unresolvedLinks.size > 12) log(`    … and ${report.unresolvedLinks.size - 12} more`);
  }

  if (report.leftovers.size) {
    log(`\n  Unrecognised shortcodes still in the output:`);
    for (const [code, where] of report.leftovers) {
      log(`    [${code}] in ${where.length} file(s), e.g. ${where[0]}`);
    }
  }

  log("");
}

main().catch((err) => {
  console.error("\nExport failed:", err.message);
  process.exitCode = 1;
});
