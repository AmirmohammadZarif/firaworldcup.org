import TurndownService from "turndown";
import { tidyMarkdown } from "./clean.mjs";

const turndown = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  emDelimiter: "_",
});

// Divi wraps almost everything in styled spans/divs that carry no meaning
// once the content is Markdown. Unwrap them instead of letting Turndown
// pass them through as raw HTML.
turndown.addRule("unwrapPresentational", {
  filter: (node) =>
    ["SPAN", "DIV", "SECTION"].includes(node.nodeName) && !node.getAttribute("data-keep"),
  replacement: (content) => content,
});

// Drop inline styling that survived the page builder.
turndown.addRule("dropEmptyFormatting", {
  filter: (node) =>
    ["B", "STRONG", "I", "EM"].includes(node.nodeName) && !node.textContent.trim(),
  replacement: () => "",
});

export function htmlToMarkdown(html) {
  return tidyMarkdown(turndown.turndown(html || ""));
}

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

function yamlValue(value, indent) {
  const pad = "  ".repeat(indent);

  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return "\n" + value.map((item) => {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const inner = yamlBlock(item, indent + 1).replace(/^\s{2}/, "");
        return `${pad}- ${inner.trimStart()}`;
      }
      return `${pad}- ${yamlScalar(item)}`;
    }).join("\n");
  }

  if (value && typeof value === "object") {
    return "\n" + yamlBlock(value, indent);
  }

  return yamlScalar(value);
}

function yamlBlock(obj, indent = 0) {
  const pad = "  ".repeat(indent);
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0))
    .map(([k, v]) => {
      const rendered = yamlValue(v, indent + 1);
      return rendered.startsWith("\n") ? `${pad}${k}:${rendered}` : `${pad}${k}: ${rendered}`;
    })
    .join("\n");
}

/** Build a complete Markdown file: YAML frontmatter + body. */
export function toMarkdownFile(frontmatter, body) {
  return `---\n${yamlBlock(frontmatter)}\n---\n\n${body}\n`;
}
