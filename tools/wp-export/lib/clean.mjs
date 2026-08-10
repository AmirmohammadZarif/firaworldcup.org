/**
 * Divi / shortcode cleanup.
 *
 * The live site stores page-builder markup inside post_content, and because
 * the shortcodes were never parsed on output, WordPress' texturizer mangled
 * their attribute quotes into entities (`fb_built=&#8221;1&#8243;`). The
 * patterns below therefore match on the bracket + tag name only, so they work
 * on the raw HTML regardless of how the attribute quotes were encoded.
 */

/** Any of the quote characters WordPress may have left around an attribute. */
const QUOTE = `(?:&#8220;|&#8221;|&#8243;|&quot;|"|')`;

/** Page-builder shortcode families whose scaffolding carries no content. */
const BUILDER_SHORTCODE = /\[\/?(?:et_pb_|dsm_|vc_)[a-z0-9_]*[^\]]*\]/gi;

/** Divi Supreme text modules keep their visible copy in an attribute. */
const DSM_TEXT_MODULE = new RegExp(
  `\\[dsm_[a-z0-9_]*[^\\]]*?\\b[a-z_]*text=${QUOTE}([^&"']*?)${QUOTE}[^\\]]*\\]`,
  "gi",
);

/** `heading_html_tag="h1"` on a Divi Supreme module. */
const DSM_HEADING_TAG = new RegExp(`heading_html_tag=${QUOTE}(h[1-6])${QUOTE}`, "i");

/** Inline scripts/styles that the builder injected into the stored content. */
const SCRIPT_OR_STYLE = /<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi;

/** A paragraph left holding nothing but whitespace/&nbsp; after a strip. */
const EMPTY_PARAGRAPH = /<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi;

/**
 * A *plausible* leftover shortcode: it has attributes, or a closing partner.
 * Without this the reporter flags ordinary prose — IPA transcriptions like
 * `[sɐ̃w luˈis]`, acronyms like `[FFC]`, and obfuscated addresses such as
 * `info[at]firaworldcup[dot]org` all look like shortcodes to a naive regex.
 */
const LIKELY_SHORTCODE = /\[([a-z][a-z0-9_-]*)(?:\s+[^\]]*=[^\]]*)\]|\[\/([a-z][a-z0-9_-]*)\]/gi;

/**
 * Strip page-builder scaffolding from a post body.
 * Returns the cleaned HTML plus any shortcodes that survived, so the caller
 * can surface content that needs a human decision instead of silently losing it.
 */
export function stripBuilderShortcodes(html) {
  const cleaned = (html || "")
    .replace(SCRIPT_OR_STYLE, "")
    // Promote Divi Supreme heading modules before the scaffolding is dropped,
    // otherwise their only copy — which lives in an attribute — is lost.
    .replace(DSM_TEXT_MODULE, (match, text) => {
      const value = decodeEntities(text);
      if (!value) return "";
      const tag = (match.match(DSM_HEADING_TAG)?.[1] || "h2").toLowerCase();
      return `<${tag}>${value}</${tag}>`;
    })
    .replace(BUILDER_SHORTCODE, "")
    .replace(EMPTY_PARAGRAPH, "")
    .trim();

  const leftovers = new Set();
  for (const [, open, close] of cleaned.matchAll(LIKELY_SHORTCODE)) {
    leftovers.add((open || close).toLowerCase());
  }

  return { html: cleaned, leftovers: [...leftovers] };
}

/**
 * Decode the handful of entities that show up in WordPress *titles*.
 * Titles are emitted into YAML frontmatter rather than through the HTML
 * converter, so they need their own pass.
 */
export function decodeEntities(text) {
  if (!text) return "";
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&hellip;/g, "…")
    .replace(/&[lr]squo;/g, "'")
    .replace(/&[lr]dquo;/g, '"')
    .replace(/&[nm]dash;/g, "—")
    .trim();
}

/** Collapse the whitespace that Divi stripping tends to leave behind. */
export function tidyMarkdown(md) {
  return md
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
