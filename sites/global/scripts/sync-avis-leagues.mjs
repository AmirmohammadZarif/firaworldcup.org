#!/usr/bin/env node
/**
 * Pulls each RoboWorld Cup edition's leagues from AVIS Events
 * (events.avisengine.com, FIRA's registration site) into
 * src/data/avis-editions.json.
 *
 * Every edition there has a page per league with that year's rules,
 * registration and teams. The league pages here link to them, one link per
 * edition, so a team reading about HuroCup can go straight to the HuroCup
 * page of the edition they are entering.
 *
 * Run by hand when a new edition opens; the output is committed, so builds
 * never depend on AVIS being reachable:
 *
 *   npm run sync-avis -w @fira/site-global
 *
 * AVIS has no league slugs in its public pages, and it splits many leagues
 * into divisions ("HuroCup Kid Size", "Mission Impossible (U14)"). RULES maps
 * each AVIS title to one of our leagues; what is left of the title after the
 * league's name becomes the division label. Titles that match no rule are
 * printed, so a new league is noticed rather than silently dropped.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = "https://events.avisengine.com";
const OUT = fileURLToPath(new URL("../src/data/avis-editions.json", import.meta.url));

/** The World Cup editions on AVIS, by event slug. Add a year when it opens. */
const EDITIONS = ["fira-2017", "fira-2018", "fira-2019", "fira-2023", "fira-2024", "fira-2025", "fira-2026"];

/**
 * First match wins, so the narrower patterns come first. `name` is the part
 * of the title that names the league; the rest is the division.
 */
const RULES = [
  { test: /air autonomous race.*\((u14|u19)\)/i, league: "autonomous-race-u19", name: /^(fira )?air autonomous race\s*/i },
  { test: /autonomous race/i, league: "autonomous-race", name: /^(fira )?(air )?autonomous race\s*/i },
  { test: /emergency service.*indoor/i, league: "emergency-service-indoor", name: /^(air )?emergency service\s*/i },
  { test: /emergency service.*outdoor/i, league: "emergency-service-outdoor", name: /^(air )?emergency service\s*/i },
  { test: /autonomous cars.*simulation/i, league: "autonomous-cars-simulation-u19-pro", name: /^autonomous cars( challenge)?\s*/i },
  { test: /autonomous cars/i, league: "autonomous-cars", name: /^autonomous cars( challenge)?\s*/i },
  { test: /innovation (and|&) business.*\((u14|u19)\)/i, league: "innovation-and-business-u19", name: /^innovation (and|&) business\s*/i },
  { test: /innovation (and|&) business/i, league: "innovation-and-business", name: /^innovation (and|&) business\s*/i },
  { test: /simurosot/i, league: "simurosot", name: /^simurosot\s*/i },
  { test: /hurocup junior/i, league: "hurocup-junior", name: /^hurocup junior\s*/i },
  { test: /hurocup/i, league: "hurocup", name: /^hurocup\s*/i },
  { test: /androsot/i, league: "androsot", name: /^androsot( \(android soccer tournament\))?\s*/i },
  { test: /robosot/i, league: "robosot", name: /^robosot\s*/i },
  { test: /cliff hanger/i, league: "cliff-hanger", name: /^cliff hanger\s*/i },
  { test: /drc[- ]explorer/i, league: "drc-explorer", name: /^drc[- ]explorer\s*/i },
  { test: /mission impossible/i, league: "mission-impossible", name: /^mission impossible\s*/i },
  { test: /sports? robots?/i, league: "sports-robot", name: /^(wheeled )?sports? robots?\s*/i },
];

/** "(U14)" → "U14", "Kid Size" stays, "" when the title is just the league. */
const division = (title, name) =>
  title.replace(name, "").replace(/^[\s:–-]+/, "").replace(/^\((.*)\)$/, "$1").trim();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(path) {
  const response = await fetch(BASE + path, { headers: { "User-Agent": "fira-site-sync" } });
  if (!response.ok) throw new Error(`${response.status} ${path}`);
  await sleep(250); // be gentle with the registration site
  return response.text();
}

const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim();

const editions = [];
const unmatched = [];

for (const slug of EDITIONS) {
  const list = await get(`/events/${slug}/leagues`);
  const ids = [...new Set([...list.matchAll(new RegExp(`/events/${slug}/league/(\\d+)`, "g"))].map((m) => m[1]))];
  const year = Number(slug.match(/\d{4}/)[0]);
  const leagues = {};

  for (const id of ids) {
    const page = await get(`/events/${slug}/league/${id}`);
    const title = decode(page.match(/<h1[^>]*>([^<]+)/)?.[1] ?? "");
    const rules = page.match(/href="([^"]+)"[^>]*>Read the Rules/)?.[1];
    const rule = RULES.find((r) => r.test.test(title));
    if (!rule) {
      unmatched.push(`${year}: ${title}`);
      continue;
    }
    (leagues[rule.league] ??= []).push({
      division: division(title, rule.name),
      url: `${BASE}/events/${slug}/league/${id}`,
      // Some AVIS leagues point their rules back at this site's old WordPress
      // pages; a link from here to there would only lead back to this page.
      ...(rules && !/firaworldcup\.org/.test(rules) && { rules: decode(rules) }),
    });
  }

  const eventTitle = decode(list.match(/<title>(?:Leagues[^-]*-\s*)?([^<|]+?)\s*(?:\||<)/)?.[1] ?? `FIRA RoboWorld Cup ${year}`);
  if (Object.keys(leagues).length === 0) {
    console.log(`[sync-avis] ${year}: no leagues listed on AVIS, skipped`);
    continue;
  }
  editions.push({ year, title: eventTitle, url: `${BASE}/events/${slug}`, leagues });
  for (const list of Object.values(leagues)) list.sort((a, b) => a.division.localeCompare(b.division));
  const matched = Object.values(leagues).flat().length;
  console.log(`[sync-avis] ${year}: ${matched} of ${ids.length} AVIS leagues matched`);
}

editions.sort((a, b) => b.year - a.year);
writeFileSync(OUT, `${JSON.stringify({ source: BASE, editions }, null, 2)}\n`);
console.log(`[sync-avis] wrote ${OUT}`);
if (unmatched.length) {
  console.log(`[sync-avis] no league here for these (add a rule, or ignore):`);
  for (const line of unmatched) console.log(`  ${line}`);
}
