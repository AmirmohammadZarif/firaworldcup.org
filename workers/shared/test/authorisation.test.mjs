import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  CategoryAdmins,
  authorise,
  leagueCategory,
  parseIdList,
  readFrontmatter,
} from "../src/authorisation.mjs";

test("parseIdList reads a comma or space separated secret", () => {
  assert.deepEqual([...parseIdList("111, 222 333")], [111, 222, 333]);
  assert.deepEqual([...parseIdList("")], []);
  assert.deepEqual([...parseIdList(undefined)], []);
});

test("parseIdList drops anything that is not a whole number", () => {
  assert.deepEqual([...parseIdList("111, nonsense, 4.5, ")], [111, 4]);
});

test("readFrontmatter returns null rather than throwing on bad input", () => {
  assert.equal(readFrontmatter(""), null);
  assert.equal(readFrontmatter("no frontmatter here"), null);
  assert.equal(readFrontmatter("---\n: : not yaml : :\n---"), null);
});

test("readFrontmatter parses a category file", () => {
  const data = readFrontmatter(
    ["---", "title: FIRA Air", "admin:", "  telegram_id: 42", "---", "", "Body"].join("\n"),
  );
  assert.equal(data.admin.telegram_id, 42);
});

/** A stub standing in for GitHubRepo.readFile. */
function repoWith(idsByCategory, leagueCategories = {}) {
  return {
    async readFile(path) {
      const category = path.match(/categories\/(.+)\.md$/)?.[1];
      if (category) {
        const id = idsByCategory[category];
        return ["---", `title: ${category}`, "admin:", `  telegram_id: ${id ?? "~"}`, "---"].join(
          "\n",
        );
      }

      const league = path.match(/leagues\/(.+)\.md$/)?.[1];
      if (league && leagueCategories[league]) {
        return ["---", `title: ${league}`, `category: ${leagueCategories[league]}`, "---"].join(
          "\n",
        );
      }

      return null;
    },
  };
}

test("CategoryAdmins maps a Telegram id to the categories it administers", async () => {
  const admins = new CategoryAdmins(repoWith({ air: 42, sports: 7 }));
  assert.deepEqual(await admins.categoriesFor(42), ["air"]);
  assert.deepEqual(await admins.categoriesFor(7), ["sports"]);
  assert.deepEqual(await admins.categoriesFor(999), []);
});

test("CategoryAdmins does not treat an unassigned category as a match", async () => {
  // Unassigned categories parse to null; a lookup for a bogus id must not
  // collect every category that happens to have no admin yet.
  const admins = new CategoryAdmins(repoWith({ air: 42 }));
  assert.deepEqual(await admins.categoriesFor(null), []);
  assert.deepEqual(await admins.categoriesFor(undefined), []);
});

test("one person can administer more than one category", async () => {
  const admins = new CategoryAdmins(repoWith({ air: 42, youth: 42 }));
  assert.deepEqual((await admins.categoriesFor(42)).sort(), ["air", "youth"]);
});

test("leagueCategory resolves a league to the category it is played under", async () => {
  const repo = repoWith({}, { hurocup: "sports", "autonomous-race": "air" });
  assert.equal(await leagueCategory(repo, "hurocup"), "sports");
  assert.equal(await leagueCategory(repo, "autonomous-race"), "air");
});

test("leagueCategory returns null for a league that does not exist", async () => {
  const repo = repoWith({}, { hurocup: "sports" });
  assert.equal(await leagueCategory(repo, "quidditch"), null);
});

test("leagueCategory refuses a name that could escape the content directory", async () => {
  // The slug goes straight into a repository path, so anything but a plain
  // slug is rejected before a file is ever requested.
  const repo = repoWith({}, { hurocup: "sports" });
  assert.equal(await leagueCategory(repo, "../../../etc/passwd"), null);
  assert.equal(await leagueCategory(repo, "a/b"), null);
  assert.equal(await leagueCategory(repo, ""), null);
});

test("HQ may post news and events", () => {
  assert.equal(authorise({ collection: "news", isHq: true }).allowed, true);
  assert.equal(authorise({ collection: "events", isHq: true }).allowed, true);
});

test("HQ may also post results and teams", () => {
  const verdict = authorise({ collection: "results", isHq: true, requestedCategory: "air" });
  assert.equal(verdict.allowed, true);
  assert.equal(verdict.category, "air");
});

test("an unknown sender is refused", () => {
  const verdict = authorise({ collection: "news", isHq: false, adminCategories: [] });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /not on the list/);
});

test("a category admin may not post news", () => {
  const verdict = authorise({ collection: "news", isHq: false, adminCategories: ["air"] });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /results and teams/);
});

test("a category admin posting within their only category is allowed", () => {
  const verdict = authorise({
    collection: "results",
    isHq: false,
    adminCategories: ["air"],
    requestedCategory: "air",
  });
  assert.equal(verdict.allowed, true);
  assert.equal(verdict.category, "air");
});

test("a Sports admin may not post results for an Air league", () => {
  // The category is resolved from the named league, so this is what stops a
  // Sports admin filing HuroCup-style results under Autonomous Race.
  const verdict = authorise({
    collection: "results",
    isHq: false,
    adminCategories: ["sports"],
    requestedCategory: "air",
  });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /do not administer/);
});

test("an admin of several categories must have one resolved", () => {
  const verdict = authorise({
    collection: "results",
    isHq: false,
    adminCategories: ["air", "youth"],
  });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /Say which category/);
});

test("an unknown collection is refused even for HQ", () => {
  const verdict = authorise({ collection: "invoices", isHq: true });
  assert.equal(verdict.allowed, false);
});
