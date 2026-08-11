/**
 * Turning an incoming message into a content file.
 *
 * The Markdown these produce has to satisfy the same Zod schemas as anything
 * written through the CMS — an entry that fails validation breaks the build
 * for the whole site, not just for itself.
 */

/** Escape a scalar for YAML, quoting only when the value actually needs it. */
function yamlScalar(value) {
  if (value === null || value === undefined) return '""';
  if (typeof value === "number" || typeof value === "boolean") return String(value);

  const str = String(value);
  const needsQuoting =
    str === "" ||
    /^[\s>|*&!%@`{}[\],#?:-]/.test(str) ||
    /[:#]\s/.test(str) ||
    /[\n"']/.test(str) ||
    /\s$/.test(str) ||
    /^(true|false|null|yes|no|on|off|~)$/i.test(str) ||
    /^-?\d+(\.\d+)?$/.test(str);

  if (!needsQuoting) return str;
  return `"${str.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
}

function yamlBlock(obj, indent = 0) {
  const pad = "  ".repeat(indent);

  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0))
    .map(([key, value]) => {
      if (Array.isArray(value)) {
        const items = value.map((item) => `${pad}  - ${yamlScalar(item)}`).join("\n");
        return `${pad}${key}:\n${items}`;
      }
      if (value && typeof value === "object") {
        return `${pad}${key}:\n${yamlBlock(value, indent + 1)}`;
      }
      return `${pad}${key}: ${yamlScalar(value)}`;
    })
    .join("\n");
}

/** Build a complete Markdown file: YAML frontmatter plus body. */
export function toMarkdownFile(frontmatter, body = "") {
  return `---\n${yamlBlock(frontmatter)}\n---\n\n${body.trim()}\n`;
}

/**
 * A filesystem- and URL-safe slug.
 *
 * Titles arrive in whatever language and script the sender used, so a slug
 * that keeps only ASCII can come out empty; the caller supplies a fallback
 * rather than letting that produce a file called ".md".
 */
export function slugify(text, fallback = "entry") {
  const slug = (text || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 70);

  return slug || fallback;
}

/** `2026-08-11-some-title`, so entries sort chronologically in the directory. */
export function datedSlug(title, date = new Date(), fallback = "entry") {
  return `${date.toISOString().slice(0, 10)}-${slugify(title, fallback)}`;
}

/**
 * Split a message into a title and a body.
 *
 * The convention is the first line is the headline and the rest is the story,
 * which is how people naturally write a short post anyway.
 */
export function splitTitleAndBody(text) {
  const lines = (text || "").trim().split("\n");
  const title = (lines.shift() || "").trim().replace(/^#+\s*/, "");
  return { title, body: lines.join("\n").trim() };
}

/** A one-line summary for listings, cut on a word boundary. */
export function summarise(body, limit = 200) {
  const flat = (body || "").replace(/\s+/g, " ").trim();
  if (flat.length <= limit) return flat;
  const cut = flat.slice(0, limit);
  return `${cut.slice(0, cut.lastIndexOf(" ")).trimEnd()}…`;
}
