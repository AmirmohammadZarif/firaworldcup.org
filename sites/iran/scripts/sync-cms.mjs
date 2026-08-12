#!/usr/bin/env node
/**
 * Copies the Sveltia CMS bundle out of node_modules and into public/admin/.
 *
 * The upstream instructions load the editor from unpkg. Serving it ourselves
 * instead means the admin panel keeps working when a CDN is having a bad day,
 * and — because the version is pinned in package.json — that HQ never arrives
 * to an editor that silently changed overnight.
 *
 * The copied file is a build artefact and is gitignored; this runs before both
 * `dev` and `build`, so a fresh clone gets it from `npm install` onwards.
 */

import { copyFile, mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));

// The package only exports its root, so the bundle is located relative to the
// resolved entry point rather than imported by subpath.
const distDir = dirname(require.resolve("@sveltia/cms"));

// The classic build, not the .mjs one: index.html loads it with a plain
// <script src>, and the editor must not be loaded as a module.
const source = join(distDir, "sveltia-cms.js");
const target = join(here, "..", "public", "admin", "sveltia-cms.js");

await mkdir(dirname(target), { recursive: true });
await copyFile(source, target);

const { version } = JSON.parse(
  await readFile(resolve(distDir, "..", "package.json"), "utf8"),
);
console.log(`[sync-cms] Sveltia CMS ${version} → public/admin/sveltia-cms.js`);
