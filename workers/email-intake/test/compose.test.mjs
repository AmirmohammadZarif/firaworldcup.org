import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  DEFAULT_ROUTES,
  bodyText,
  buildEntry,
  chooseSlug,
  htmlToMarkdown,
  normalise,
  parseRoutes,
  parseSubject,
  pickImages,
  replyText,
  resolveLabels,
  routeFor,
} from "../src/compose.mjs";
import { buildReply, encodeHeader, replySubject } from "../src/mime.mjs";

const routes = parseRoutes(
  JSON.stringify({
    news: { site: "global", url: "https://firaworldcup.org/" },
    iran: { site: "iran", url: "https://iran.firaworldcup.org", categories: false },
  }),
);
const global = routes.news;
const leagues = ["hurocup", "hurocup-junior", "autonomous-cars", "robosot"];

/* ---- Routes ---------------------------------------------------------------- */

test("routes pick the site from the recipient's local part", () => {
  assert.equal(routeFor("news@intake.firaworldcup.org", routes).site, "global");
  assert.equal(routeFor("IRAN@intake.firaworldcup.org", routes).site, "iran");
  assert.equal(routeFor("iran+photos@intake.firaworldcup.org", routes).site, "iran");
  assert.equal(routeFor("typo@intake.firaworldcup.org", routes).site, "global", "unknown → first");
  assert.equal(global.url, "https://firaworldcup.org", "trailing slash trimmed");
  assert.equal(routes.iran.categories, false);
  assert.deepEqual(parseRoutes(undefined), DEFAULT_ROUTES);
});

test("routes refuse a site name that could escape the sites folder", () => {
  assert.throws(() => parseRoutes('{"x": {"site": "../etc"}}'));
});

/* ---- Subject --------------------------------------------------------------- */

test("subject tags are split from the headline", () => {
  const { title, labels, flags } = parseSubject("[Sports] [HuroCup, review] Results from 2026");
  assert.equal(title, "Results from 2026");
  assert.deepEqual(labels, ["Sports", "HuroCup"]);
  assert.ok(flags.has("review"));
});

test("reply and forward prefixes are dropped before tags", () => {
  const { title, labels } = parseSubject("Fwd: RE: [Air] Call for teams");
  assert.equal(title, "Call for teams");
  assert.deepEqual(labels, ["Air"]);
});

test("a bare help subject asks for instructions", () => {
  assert.ok(parseSubject("help").flags.has("help"));
  assert.ok(parseSubject("[help]").flags.has("help"));
  assert.ok(!parseSubject("Help wanted: volunteers for 2026").flags.has("help"));
});

test("Persian commas separate tags too", () => {
  assert.deepEqual(parseSubject("[ورزشی، hurocup] خبر").labels, ["ورزشی", "hurocup"]);
});

/* ---- Labels ---------------------------------------------------------------- */

test("labels resolve to categories and leagues by name", () => {
  const found = resolveLabels(["FIRA Sports", "HuroCup Junior", "autonomous-cars", "Quidditch"], {
    leagues,
  });
  assert.deepEqual(found.categories, ["sports"]);
  assert.deepEqual(found.leagues, ["hurocup-junior", "autonomous-cars"]);
  assert.deepEqual(found.unknown, ["Quidditch"]);
});

test("a site without categories reports category tags as unknown", () => {
  const found = resolveLabels(["Sports", "hurocup"], { leagues, categories: false });
  assert.deepEqual(found.categories, []);
  assert.deepEqual(found.leagues, ["hurocup"]);
  assert.deepEqual(found.unknown, ["Sports"]);
});

/* ---- Body ------------------------------------------------------------------ */

test("quoted replies and signatures are dropped", () => {
  const text = "The news.\n\nMore news.\n\n-- \nDr. Someone\n+1 555 0100\n\nOn Mon, X wrote:\n> old";
  assert.equal(normalise(text), "The news.\n\nMore news.");
  assert.equal(normalise("Hi\n> quoted\nthere"), "Hi\nthere");
});

test("HTML keeps its links and lists", () => {
  const md = htmlToMarkdown(
    '<p>Read <a href="https://x.org/rules">the rules</a>.</p><ul><li>One</li><li>Two</li></ul><p>A &amp; B</p>',
  );
  assert.match(md, /\[the rules\]\(https:\/\/x\.org\/rules\)/);
  assert.match(md, /- One\n- Two/);
  assert.match(md, /A & B/);
});

test("the text part is preferred over HTML", () => {
  assert.equal(bodyText({ text: "plain", html: "<b>rich</b>" }), "plain");
  assert.equal(bodyText({ html: "<p>rich</p>" }), "rich");
});

/* ---- Images ---------------------------------------------------------------- */

const image = (kb, name = "poster.jpg", mimeType = "image/jpeg") => ({
  filename: name,
  mimeType,
  content: new Uint8Array(kb * 1024).buffer,
});

test("signature logos are skipped, oversize images reported", () => {
  const { images, skipped } = pickImages([
    image(4, "logo.png", "image/png"),
    image(300),
    image(9000, "huge.jpg"),
    { filename: "doc.pdf", mimeType: "application/pdf", content: new ArrayBuffer(50000) },
  ]);
  assert.equal(images.length, 1);
  assert.equal(skipped.length, 1);
  assert.match(skipped[0], /huge\.jpg is over 8 MB/);
});

/* ---- Entry ----------------------------------------------------------------- */

const date = new Date("2026-07-20T10:30:00.123Z");
const filed = { categories: ["sports"], leagues: ["hurocup"], unknown: [] };

test("the entry has a cover, a gallery and the filing", () => {
  const files = buildEntry({
    route: global,
    slug: "2026-07-20-results",
    title: "Results",
    body: "Well played.",
    date,
    images: [image(300, "a.jpeg"), image(300, "b.png", "image/png")],
    filed,
    draft: false,
    sender: "hq@firaworldcup.org",
    existing: null,
  });
  assert.deepEqual(
    files.map((f) => f.path),
    [
      "sites/global/public/uploads/2026-07-20-results.jpg",
      "sites/global/public/uploads/2026-07-20-results-2.png",
      "sites/global/src/content/news/2026-07-20-results.md",
    ],
  );
  const md = files[2].content;
  assert.match(md, /^cover: \/uploads\/2026-07-20-results\.jpg$/m);
  assert.match(md, /categories:\n {2}- sports/);
  assert.match(md, /leagues:\n {2}- hurocup/);
  assert.match(md, /date: 2026-07-20T10:30:00$/m);
  assert.match(md, /!\[\]\(\/uploads\/2026-07-20-results-2\.png\)\n$/);
  assert.doesNotMatch(md, /coverAlt/, "no invented alt text");
});

test("a site without categories gets no categories field", () => {
  const [file] = buildEntry({
    route: routes.iran,
    slug: "s",
    title: "T",
    body: "B",
    date,
    images: [],
    filed: { categories: [], leagues: ["huro-cup"] },
    draft: true,
    sender: "a@b.org",
    existing: null,
  });
  assert.equal(file.path, "sites/iran/src/content/news/s.md");
  assert.doesNotMatch(file.content, /categories/);
  assert.match(file.content, /^draft: true$/m);
});

test("an update keeps the original date and cover", () => {
  const [file] = buildEntry({
    route: global,
    slug: "s",
    title: "T",
    body: "Fixed typo.",
    date,
    images: [],
    filed,
    draft: false,
    sender: "a@b.org",
    existing: { date: "2026-07-20T08:00:00", cover: "/uploads/old.jpg", coverAlt: "Old" },
  });
  assert.match(file.content, /^date: 2026-07-20T08:00:00$/m);
  assert.match(file.content, /^cover: \/uploads\/old\.jpg$/m);
  assert.match(file.content, /^coverAlt: Old$/m);
});

/* ---- Slugs ----------------------------------------------------------------- */

const store = (entries) => async (slug) => entries[slug] ?? null;
const mine = { title: "Results", source: { origin: "email", author: "me@x.org" } };

test("same subject, same sender, same day updates the post", async () => {
  const result = await chooseSlug(
    { title: "Results", date, sender: "me@x.org" },
    store({ "2026-07-20-results": mine }),
  );
  assert.equal(result.slug, "2026-07-20-results");
  assert.equal(result.existing, mine);
});

test("someone else's post with the same subject is never overwritten", async () => {
  const result = await chooseSlug(
    { title: "Results", date, sender: "other@x.org" },
    store({ "2026-07-20-results": mine }),
  );
  assert.equal(result.slug, "2026-07-20-results-2");
  assert.equal(result.existing, null);
});

test("two different Persian headlines from one sender are two posts", async () => {
  const first = { title: "خبر اول", source: { origin: "email", author: "me@x.org" } };
  const result = await chooseSlug(
    { title: "خبر دوم", date, sender: "me@x.org" },
    store({ "2026-07-20-email-entry": first }),
  );
  assert.equal(result.slug, "2026-07-20-email-entry-2");
});

/* ---- Replies --------------------------------------------------------------- */

test("the published reply links the page and the editor", () => {
  const text = replyText({
    outcome: "published",
    route: global,
    slug: "2026-07-20-results",
    title: "Results",
    filed,
    warnings: ["“Quidditch” is not a category or league on this site, so it was ignored."],
  });
  assert.match(text, /^Published: Results/);
  assert.match(text, /https:\/\/firaworldcup\.org\/news\/2026-07-20-results\//);
  assert.match(text, /admin\/#\/collections\/news\/entries\/2026-07-20-results/);
  assert.match(text, /Filed under: sports, hurocup/);
  assert.match(text, /Quidditch/);
});

test("the review reply links the pull request", () => {
  const text = replyText({
    outcome: "review",
    route: global,
    slug: "s",
    title: "T",
    filed: { categories: [], leagues: [] },
    pullUrl: "https://github.com/o/r/pull/7",
  });
  assert.match(text, /^Sent for review/);
  assert.match(text, /pull\/7/);
  assert.match(text, /Not filed/);
});

test("reply headers thread, encode Persian and mark it automatic", () => {
  const raw = buildReply({
    from: "news@intake.firaworldcup.org",
    to: "chair@example.org",
    subject: "[Sports] خبر",
    messageId: "<abc@mail.example.org>",
    text: "Published: خبر",
  });
  assert.match(raw, /^In-Reply-To: <abc@mail\.example\.org>\r$/m);
  assert.match(raw, /^Subject: =\?UTF-8\?B\?/m);
  assert.match(raw, /^Auto-Submitted: auto-replied\r$/m);
  const body = raw.split("\r\n\r\n")[1].replace(/\r\n/g, "");
  assert.equal(new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))), "Published: خبر");
  assert.equal(replySubject("Re: x"), "Re: x");
  assert.equal(encodeHeader("plain"), "plain");
});
