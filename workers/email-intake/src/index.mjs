import PostalMime from "postal-mime";
import { EmailMessage } from "cloudflare:email";
import { GitHubRepo } from "@fira/worker-shared/github";
import { readFrontmatter } from "@fira/worker-shared/authorisation";
import { parseAllowlist, verifySender } from "./sender.mjs";
import {
  HELP_TEXT,
  bodyText,
  buildEntry,
  chooseSlug,
  parseRoutes,
  parseSubject,
  pickImages,
  replyText,
  resolveLabels,
  routeFor,
} from "./compose.mjs";
import { buildReply } from "./mime.mjs";

/**
 * Trusted-email intake.
 *
 * Mail from a registered sender becomes a news entry on the site the address
 * belongs to, and the sender gets a reply saying what happened — published
 * with its link, saved as a draft, or sent for review — instead of silence.
 *
 * Two kinds of sender, both secrets so the lists never appear in the repo:
 *
 *   TRUSTED_SENDERS  publish straight to the site (HQ, the press office)
 *   REVIEW_SENDERS   their posts open a pull request for HQ to check, with a
 *                    preview of the real page (league chairs, committees)
 *
 * Anyone in either list can ask for review with "[review]" in the subject.
 * Who is trusted is decided by sender.mjs — read the note there on why the
 * From header is not what gets matched.
 */

export default {
  async email(message, env) {
    const publishers = parseAllowlist(env.TRUSTED_SENDERS);
    const reviewers = parseAllowlist(env.REVIEW_SENDERS);
    const verdict = verifySender({
      envelopeFrom: message.from,
      headerFrom: message.headers.get("from"),
      authResults: message.headers.get("authentication-results"),
      allowlist: new Set([...publishers, ...reviewers]),
    });

    if (!verdict.allowed) {
      // Rejecting at SMTP tells a genuine sender who mistyped something that
      // their mail did not arrive. The reason is deliberately vague: it should
      // not confirm which addresses are on the list.
      console.warn(`rejected: ${verdict.reason}`);
      message.setReject("This address only accepts mail from registered FIRA editors.");
      return;
    }

    // An out-of-office or a mailing-list copy is not a post, and answering it
    // could start a loop between two auto-responders.
    const auto = (message.headers.get("auto-submitted") ?? "no").toLowerCase();
    const precedence = (message.headers.get("precedence") ?? "").toLowerCase();
    if (auto !== "no" || ["bulk", "list", "junk"].includes(precedence)) {
      console.log(`ignored automatic mail from ${verdict.sender}`);
      return;
    }

    const sender = verdict.sender;
    const tier = publishers.has(sender) ? "publisher" : "reviewed";
    const email = await PostalMime.parse(message.raw);

    let text;
    try {
      text = await handle({ email, env, sender, tier, recipient: message.to });
    } catch (error) {
      console.error(`intake failed for ${sender}:`, error);
      text = [
        "Sorry — your post could not be saved, and nothing was changed on the site.",
        "",
        "The site admins have been notified in the logs. You can try again in a few",
        "minutes, or post it through the site editor instead.",
      ].join("\n");
    }

    await reply(message, email, text);
  },
};

async function handle({ email, env, sender, tier, recipient }) {
  const route = routeFor(recipient, parseRoutes(env.ROUTES));
  const { title, labels, flags } = parseSubject(email.subject);

  if (flags.has("help")) return HELP_TEXT;
  if (!title) return `Your email had no subject, so nothing was posted. The subject is the headline.\n\n${HELP_TEXT}`;

  const repo = new GitHubRepo({
    token: env.GITHUB_TOKEN,
    repo: env.GITHUB_REPO,
    branch: env.GITHUB_BRANCH || "main",
    authorName: "FIRA email intake",
    authorEmail: env.COMMIT_EMAIL || "bot@firaworldcup.org",
  });

  const content = `sites/${route.site}/src/content`;
  const leagues = (await repo.listDir(`${content}/leagues`))
    .filter((name) => name.endsWith(".md"))
    .map((name) => name.slice(0, -3));
  const filed = resolveLabels(labels, { leagues, categories: route.categories });

  const warnings = filed.unknown.map(
    (label) => `“${label}” is not a category or league on this site, so it was ignored.`,
  );
  const body = bodyText(email);
  const { images, skipped } = pickImages(email.attachments);
  warnings.push(...skipped.map((reason) => `An image was left out: ${reason}.`));
  if (!body && images.length === 0) warnings.push("The email had no text or images, so the post is just a headline.");

  const review = tier === "reviewed" || flags.has("review");
  const draft = flags.has("draft");

  const now = new Date();
  const { slug, existing } = await chooseSlug({ title, date: now, sender }, async (candidate) =>
    readFrontmatter(await repo.readFile(`${content}/news/${candidate}.md`)),
  );

  const files = buildEntry({ route, slug, title, body, date: now, images, filed, draft, sender, existing });
  const commitMessage = `news: ${existing ? "update " : ""}${title}\n\nSent by email from ${sender}.`;

  if (review) {
    const pull = await repo.openPullRequest({
      files,
      message: commitMessage,
      branch: `email/${slug}-${now.getTime().toString(36)}`,
      title: `News by email: ${title}`,
      body: [
        `Sent by email from **${sender}** for review.`,
        "",
        `- Page once merged: ${route.url}/news/${slug}/`,
        `- Filed under: ${[...filed.categories, ...filed.leagues].join(", ") || "nothing"}`,
        draft ? "- Marked **draft**: merging saves it without publishing." : "",
        "",
        "Check the preview deployment below, edit the file on this branch if needed, then merge to publish.",
        "Close the pull request to reject it.",
      ]
        .filter((line) => line !== "")
        .join("\n"),
    });
    console.log(`opened #${pull.number} for news/${slug} from ${sender}`);
    return replyText({ outcome: "review", route, slug, title, filed, warnings, pullUrl: pull.url });
  }

  await repo.commitFiles({ files, message: commitMessage });
  console.log(`${draft ? "drafted" : existing ? "updated" : "published"} news/${slug} from ${sender}`);
  return replyText({
    outcome: draft ? "draft" : "published",
    route,
    slug,
    title,
    filed,
    warnings,
    updated: Boolean(existing),
  });
}

/**
 * Answer in the sender's own thread. A failed reply is logged, never thrown:
 * the post itself has already been saved, and Cloudflare refuses replies to
 * some messages (for example ones that did not pass DMARC alignment).
 */
async function reply(message, email, text) {
  try {
    const raw = buildReply({
      from: message.to,
      to: message.from,
      subject: email.subject,
      messageId: email.messageId ?? message.headers.get("message-id"),
      text,
    });
    await message.reply(new EmailMessage(message.to, message.from, raw));
  } catch (error) {
    console.warn(`could not reply to ${message.from}:`, error);
  }
}
