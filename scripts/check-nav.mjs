#!/usr/bin/env node
/**
 * Every internal menu link must point at a page that exists.
 *
 * The menu is edited in the CMS, so a dead link is now something an editor can
 * introduce without touching code — and a menu is the one place a 404 is most
 * visible. This ran against the built output and found five on the Iran site,
 * all pointing at pages that were listed but never written.
 *
 * External links are checked for shape only. Following them would make the
 * build depend on other people's uptime.
 *
 * Usage: node scripts/check-nav.mjs [site …]   (default: every site)
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const sites = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync("sites").filter((name) => existsSync(join("sites", name, "theme.config.json")));

let failures = 0;
let checked = 0;

for (const site of sites) {
  const dist = join("sites", site, "dist");
  if (!existsSync(dist)) {
    console.error(`[check-nav] ${site}: no dist — build it first`);
    failures++;
    continue;
  }

  const config = JSON.parse(readFileSync(join("sites", site, "theme.config.json"), "utf8"));
  const dead = [];

  const visit = (items, trail = []) => {
    for (const item of items ?? []) {
      const where = [...trail, item.label];
      const href = item.href ?? "";
      checked++;

      if (/^https?:\/\//.test(href)) {
        // shape only
      } else if (!href.startsWith("/")) {
        dead.push({ where, href, why: "not a path or an absolute URL" });
      } else {
        // Directory-style output: /news → dist/news/index.html.
        const target = href === "/" ? join(dist, "index.html") : join(dist, href, "index.html");
        if (!existsSync(target)) dead.push({ where, href, why: "no page at this path" });
      }

      visit(item.children, where);
    }
  };

  visit(config.nav);

  if (dead.length) {
    failures += dead.length;
    for (const { where, href, why } of dead) {
      console.error(`[check-nav] ${site}: ${where.join(" › ")} → ${href} — ${why}`);
    }
  } else {
    console.log(`[check-nav] ${site}: every menu link resolves`);
  }
}

if (failures) {
  console.error(`\n[check-nav] ${failures} broken menu link(s) across ${sites.length} site(s)`);
  process.exit(1);
}
console.log(`[check-nav] ${checked} links checked, all good`);
