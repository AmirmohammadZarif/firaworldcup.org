import { marked, type Token, type Tokens } from "marked";

/**
 * Rulebooks as a list of documents rather than a wall of links.
 *
 * Most leagues keep their rules in Google Docs and list them in the CMS's
 * Markdown field, one document per bullet, sometimes under a bold line naming
 * a division:
 *
 *     **HuroCup Kid**
 *
 *     - [Archery](https://docs.google.com/…)
 *     - [Sprint](https://docs.google.com/…)
 *
 * Rendered as prose that is a long bulleted list a reader has to scan for the
 * one they want, and on a phone each link is a thin target. Read as data it is
 * a set of named groups of documents, which the league page can show as cards
 * that say what each one is (Google Doc, PDF) before anyone taps it.
 *
 * Anything that does not fit that shape — a sentence of explanation, a table —
 * is kept as Markdown on the group it belongs to and rendered as prose, so
 * nothing an editor wrote is ever dropped.
 */

export type DocKind = "google_doc" | "google_sheet" | "google_drive" | "pdf" | "link";

export interface RuleDoc {
  label: string;
  url: string;
  kind: DocKind;
}

export interface RuleGroup {
  /** The bold line above the list, or undefined for the leading group. */
  title?: string;
  docs: RuleDoc[];
  /** Markdown that was not a document link, in the order it was written. */
  notes: string;
}

/** What a link points at, from its URL alone. */
export function docKind(url: string): DocKind {
  let host = "";
  let path = url;
  try {
    const parsed = new URL(url, "https://example.invalid");
    host = parsed.hostname;
    path = parsed.pathname;
  } catch {
    // A relative or malformed URL: fall through to the extension check.
  }
  if (/\.pdf$/i.test(path)) return "pdf";
  if (host === "docs.google.com") {
    if (path.startsWith("/spreadsheets")) return "google_sheet";
    return "google_doc";
  }
  if (host === "drive.google.com") return "google_drive";
  return "link";
}

/** A list item that is nothing but one link, possibly bold. */
function soleLink(item: Tokens.ListItem): RuleDoc | undefined {
  const inline = item.tokens.flatMap((token) =>
    token.type === "text" || token.type === "paragraph"
      ? ((token as Tokens.Text | Tokens.Paragraph).tokens ?? [token])
      : [token],
  );
  const meaningful = inline.filter((token) => !(token.type === "text" && !token.raw.trim()));
  if (meaningful.length !== 1) return undefined;

  let token: Token = meaningful[0];
  if (token.type === "strong" || token.type === "em") {
    const inner = (token as Tokens.Strong).tokens ?? [];
    if (inner.length !== 1) return undefined;
    token = inner[0];
  }
  if (token.type !== "link") return undefined;

  const link = token as Tokens.Link;
  return { label: link.text.trim(), url: link.href, kind: docKind(link.href) };
}

/** A paragraph that is a single bold phrase: a group heading. */
function headingText(token: Token): string | undefined {
  if (token.type === "heading") return (token as Tokens.Heading).text.replace(/[*_]/g, "").trim();
  if (token.type !== "paragraph") return undefined;
  const inline = (token as Tokens.Paragraph).tokens ?? [];
  if (inline.length !== 1 || inline[0].type !== "strong") return undefined;
  return (inline[0] as Tokens.Strong).text.replace(/[*_]/g, "").replace(/:$/, "").trim();
}

export function ruleGroups(markdown: string): RuleGroup[] {
  const groups: RuleGroup[] = [{ docs: [], notes: "" }];
  const current = () => groups[groups.length - 1];

  for (const token of marked.lexer(markdown)) {
    if (token.type === "space") continue;

    const title = headingText(token);
    if (title) {
      groups.push({ title, docs: [], notes: "" });
      continue;
    }

    if (token.type === "list") {
      const leftovers: string[] = [];
      for (const item of (token as Tokens.List).items) {
        const doc = soleLink(item);
        if (doc) current().docs.push(doc);
        else leftovers.push(item.raw.trimEnd());
      }
      if (leftovers.length) current().notes += `${leftovers.join("\n")}\n\n`;
      continue;
    }

    current().notes += `${token.raw.trimEnd()}\n\n`;
  }

  return groups.filter((group) => group.docs.length > 0 || group.notes.trim());
}

/** Total documents across all groups. */
export const countDocs = (groups: RuleGroup[]) =>
  groups.reduce((sum, group) => sum + group.docs.length, 0);
