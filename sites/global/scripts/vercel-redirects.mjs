#!/usr/bin/env node
/**
 * Writes the repository-root vercel.json from src/redirects.mjs.
 *
 * firaworldcup.org is served by Vercel, which builds from the repository
 * root. Astro's own `redirects` only emit meta-refresh pages there (a 200,
 * which carries no search ranking across), and Vercel ignores the Cloudflare
 * `_redirects` file the build also writes. Real 301s on Vercel have to come
 * from vercel.json — and Vercel reads that before the build runs, so it has
 * to be committed rather than generated during the build.
 *
 *   node scripts/vercel-redirects.mjs          rewrite vercel.json
 *   node scripts/vercel-redirects.mjs --check  fail if it is out of date
 *
 * The check runs before every build, so a redirect added to redirects.mjs (or
 * a migrated entry renamed) cannot ship without its 301.
 *
 * Every rule is limited to the firaworldcup.org hosts: the Iran site lives in
 * the same repository, and these paths are not its to redirect.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { redirects } from "../src/redirects.mjs";

const FILE = fileURLToPath(new URL("../../../vercel.json", import.meta.url));
// Only on this site's own hosts, in case another FIRA site is ever built
// from this repository on Vercel. Plain host names, one rule each: a regular
// expression here ("(www\\.)?firaworldcup\\.org") made every deployment
// fail from the commit that introduced it.
const HOSTS = ["www.firaworldcup.org", "firaworldcup.org"];

// WordPress permalinks ended in a slash and were indexed that way; the
// redirect map is written without one. Match both.
const rules = Object.entries(redirects).flatMap(([from, to]) =>
  HOSTS.flatMap((host) =>
    [from, `${from}/`].map((source) => ({
      source,
      has: [{ type: "host", value: host }],
      destination: to,
      statusCode: 301,
    })),
  ),
);

const json = `${JSON.stringify(
  {
    $schema: "https://openapi.vercel.sh/vercel.json",
    redirects: rules,
  },
  null,
  2,
)}\n`;

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(FILE, "utf8").replace(/\r\n/g, "\n");
  } catch {}
  if (current !== json) {
    console.error(
      "[vercel-redirects] vercel.json does not match src/redirects.mjs.\n" +
        "Run `npm run redirects -w @fira/site-global` and commit the result.",
    );
    process.exit(1);
  }
  console.log(`[vercel-redirects] vercel.json is current (${rules.length} rules)`);
} else {
  writeFileSync(FILE, json);
  console.log(`[vercel-redirects] wrote vercel.json (${rules.length} rules)`);
}
