import PostalMime from "postal-mime";

import { GitHubRepo } from "@fira/worker-shared/github";
import {
  datedSlug,
  summarise,
  toMarkdownFile,
} from "@fira/worker-shared/markdown";

import { parseAllowlist, verifySender } from "./sender.mjs";

/**
 * Trusted-email intake.
 *
 * Mail to the intake address from an allowlisted sender becomes a news entry
 * committed to main. Subject is the headline, the body is the article, image
 * attachments become the cover.
 *
 * Cloudflare has already rejected anything failing SPF and DKIM before this
 * runs; src/sender.mjs handles the part Cloudflare cannot, which is deciding
 * whether the authenticated sender is one of ours. See the note there on why
 * the From header is not what gets matched.
 */

const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export default {
  async email(message, env, ctx) {
    const allowlist = parseAllowlist(env.TRUSTED_SENDERS);

    const verdict = verifySender({
      envelopeFrom: message.from,
      headerFrom: message.headers.get("from"),
      authResults: message.headers.get("authentication-results"),
      allowlist,
    });

    if (!verdict.allowed) {
      // Rejecting at SMTP tells a genuine sender who mistyped something that
      // their mail did not arrive, rather than dropping it silently. The
      // reason is deliberately vague: it is visible to whoever sent it, and
      // should not confirm which addresses are on the list.
      console.warn(`rejected: ${verdict.reason}`);
      message.setReject("This address only accepts mail from registered FIRA editors.");
      return;
    }

    ctx.waitUntil(
      publish(message, env, verdict.sender).catch((error) => {
        console.error(`intake failed for ${verdict.sender}:`, error);
      }),
    );
  },
};

async function publish(message, env, sender) {
  const email = await PostalMime.parse(message.raw);

  const title = (email.subject ?? "").trim();
  if (!title) {
    console.warn(`ignored a message from ${sender} with no subject`);
    return;
  }

  const body = bodyText(email);
  const now = new Date();
  const slug = datedSlug(title, now, "email-entry");
  const path = `sites/global/src/content/news/${slug}.md`;

  const repo = new GitHubRepo({
    token: env.GITHUB_TOKEN,
    repo: env.GITHUB_REPO,
    branch: env.GITHUB_BRANCH || "main",
    authorName: "FIRA email intake",
    authorEmail: env.COMMIT_EMAIL || "bot@firaworldcup.org",
  });

  if (await repo.exists(path)) {
    console.warn(`skipped ${slug}: an entry with that name already exists`);
    return;
  }

  const files = [];
  let cover;

  for (const [index, attachment] of imageAttachments(email).entries()) {
    const bytes = new Uint8Array(attachment.content);
    if (bytes.byteLength > MAX_ATTACHMENT_BYTES) continue;

    const name = `${slug}${index === 0 ? "" : `-${index + 1}`}${extensionFor(attachment)}`;
    files.push({ path: `sites/global/public/uploads/${name}`, content: bytes });
    cover ??= `/uploads/${name}`;
  }

  files.push({
    path,
    content: toMarkdownFile(
      {
        title,
        date: now.toISOString().replace(/\.\d+Z$/, ""),
        draft: false,
        summary: summarise(body) || undefined,
        cover,
        source: { origin: "email", author: sender },
      },
      body,
    ),
  });

  await repo.commitFiles({
    files,
    message: `news: ${title}\n\nSent by email from ${sender}.`,
  });

  console.log(`published news/${slug} from ${sender}`);
}

/**
 * Prefer the plain-text part.
 *
 * The HTML alternative from a mail client is a thicket of styling that would
 * arrive in the Markdown verbatim, so it is only used when there is no text
 * part at all, and then reduced to text rather than kept as markup.
 */
function bodyText(email) {
  if (email.text?.trim()) return normalise(email.text);
  if (email.html?.trim()) return normalise(stripHtml(email.html));
  return "";
}

function stripHtml(html) {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'");
}

/**
 * Tidy the body and drop a quoted reply chain.
 *
 * Someone forwarding a thread would otherwise publish the whole history,
 * signatures and all, under the new headline.
 */
function normalise(text) {
  const withoutQuote = text
    .replace(/\r\n/g, "\n")
    .split(/\n-{2,}\s*Original Message\s*-{2,}\n|\n_{10,}\n|\nOn .+ wrote:\n/i)[0];

  return withoutQuote
    .split("\n")
    .filter((line) => !/^\s*>/.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+$/gm, "")
    .trim();
}

function imageAttachments(email) {
  return (email.attachments ?? []).filter(
    (attachment) => attachment.content && IMAGE_TYPES.has((attachment.mimeType ?? "").toLowerCase()),
  );
}

function extensionFor(attachment) {
  const fromName = (attachment.filename ?? "").match(/\.[a-z0-9]+$/i)?.[0];
  if (fromName) return fromName.toLowerCase();

  return (
    {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
      "image/gif": ".gif",
    }[(attachment.mimeType ?? "").toLowerCase()] ?? ".bin"
  );
}
