#!/usr/bin/env node
/**
 * Validates public/admin/config.yml against the Sveltia CMS JSON schema.
 *
 * The editor does not refuse a malformed config — it drops what it cannot
 * understand and carries on, so a mistyped widget shows up as a field that is
 * quietly missing from the form rather than as an error. This makes that
 * failure loud, and runs as part of the build.
 *
 * The schema ships inside the pinned @sveltia/cms package, so validation stays
 * in step with the editor version and needs no network.
 */

import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import Ajv from "ajv";
import { parse } from "yaml";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));

const packageRoot = resolve(dirname(require.resolve("@sveltia/cms")), "..");
const schemaPath = join(packageRoot, "schema", "sveltia-cms.json");
const configPath = join(here, "..", "public", "admin", "config.yml");

const [schema, config] = await Promise.all([
  readFile(schemaPath, "utf8").then(JSON.parse),
  readFile(configPath, "utf8").then((text) => parse(text)),
]);

/**
 * Sveltia refuses a collection whose fields repeat a name, but the JSON schema
 * cannot say "unique by name", so validation passes and the editor breaks only
 * once deployed. Check it here, at every level of nesting.
 */
const duplicates = [];
const checkFields = (fields, where) => {
  if (!Array.isArray(fields)) return;
  const names = new Set();
  for (const field of fields) {
    if (!field?.name) continue;
    if (names.has(field.name)) duplicates.push(`${where}: "${field.name}"`);
    names.add(field.name);
    checkFields(field.fields, `${where}.${field.name}`);
    for (const type of field.types ?? []) checkFields(type.fields, `${where}.${field.name}[${type.name}]`);
  }
};
for (const collection of config.collections ?? []) {
  checkFields(collection.fields, collection.name);
  for (const file of collection.files ?? []) checkFields(file.fields, `${collection.name}/${file.name}`);
}
if (duplicates.length) {
  console.error(`[check-cms-config] ${configPath} repeats field names:\n`);
  for (const d of duplicates) console.error(`  ${d}`);
  process.exit(1);
}

// The schema annotates patterns with `format: regex`, which Ajv only knows
// about via ajv-formats. Declaring it here keeps the real output readable
// instead of buried under three dozen "unknown format" warnings.
const ajv = new Ajv({ allErrors: true, strict: false });
ajv.addFormat("regex", (value) => {
  try {
    new RegExp(value);
    return true;
  } catch {
    return false;
  }
});
ajv.addFormat("uri", true);
const validate = ajv.compile(schema);

if (validate(config)) {
  const collections = config.collections.map((c) => c.name).join(", ");
  console.log(`[check-cms-config] valid — collections: ${collections}`);
  process.exit(0);
}

/**
 * Ajv reports every branch of a failed union, so a single mistyped property
 * produces dozens of "must be boolean / must be object" lines from branches
 * that were never going to match. Rank by how specifically an error names the
 * mistake: an unexpected property is almost always the actual cause, a wrong
 * constant next, and bare type mismatches are usually just union noise.
 */
const RANK = { additionalProperties: 0, const: 1, enum: 1, required: 2 };
const seen = new Set();
const errors = validate.errors
  .filter((e) => !["anyOf", "oneOf", "not", "if"].includes(e.keyword))
  .filter((e) => {
    const key = `${e.instancePath}|${e.keyword}|${e.params?.additionalProperty ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  })
  .sort(
    (a, b) =>
      (RANK[a.keyword] ?? 9) - (RANK[b.keyword] ?? 9) ||
      b.instancePath.length - a.instancePath.length,
  );

console.error(`[check-cms-config] ${configPath} does not match the Sveltia schema:\n`);
for (const error of errors.slice(0, 25)) {
  console.error(`  ${error.instancePath || "(root)"}`);
  console.error(`    ${error.message}${error.params?.additionalProperty ? `: ${error.params.additionalProperty}` : ""}`);
}
if (errors.length > 25) console.error(`\n  …and ${errors.length - 25} more`);
process.exit(1);
