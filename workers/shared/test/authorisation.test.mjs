import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  LeagueAdmins,
  authorise,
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

test("readFrontmatter parses a league file", () => {
  const data = readFrontmatter(
    ["---", "title: FIRA Air", "admin:", "  telegram_id: 42", "---", "", "Body"].join("\n"),
  );
  assert.equal(data.admin.telegram_id, 42);
});

/** A stub standing in for GitHubRepo.readFile. */
function repoWith(idsByLeague) {
  return {
    async readFile(path) {
      const league = path.match(/leagues\/(.+)\.md$/)[1];
      const id = idsByLeague[league];
      return [
        "---",
        `title: ${league}`,
        "admin:",
        `  telegram_id: ${id ?? "~"}`,
        "---",
      ].join("\n");
    },
  };
}

test("LeagueAdmins maps a Telegram id to the leagues it administers", async () => {
  const admins = new LeagueAdmins(repoWith({ air: 42, sports: 7 }));
  assert.deepEqual(await admins.leaguesFor(42), ["air"]);
  assert.deepEqual(await admins.leaguesFor(7), ["sports"]);
  assert.deepEqual(await admins.leaguesFor(999), []);
});

test("LeagueAdmins does not treat an unassigned league as a match", async () => {
  // Unassigned leagues parse to null; a lookup for a bogus id must not collect
  // every league that happens to have no admin yet.
  const admins = new LeagueAdmins(repoWith({ air: 42 }));
  assert.deepEqual(await admins.leaguesFor(null), []);
  assert.deepEqual(await admins.leaguesFor(undefined), []);
});

test("LeagueAdmins can administer more than one league", async () => {
  const admins = new LeagueAdmins(repoWith({ air: 42, youth: 42 }));
  assert.deepEqual((await admins.leaguesFor(42)).sort(), ["air", "youth"]);
});

test("HQ may post news and events", () => {
  assert.equal(authorise({ collection: "news", isHq: true }).allowed, true);
  assert.equal(authorise({ collection: "events", isHq: true }).allowed, true);
});

test("HQ may also post results and teams", () => {
  const verdict = authorise({ collection: "results", isHq: true, requestedLeague: "air" });
  assert.equal(verdict.allowed, true);
  assert.equal(verdict.league, "air");
});

test("an unknown sender is refused", () => {
  const verdict = authorise({ collection: "news", isHq: false, adminLeagues: [] });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /not on the list/);
});

test("a league admin may not post news", () => {
  const verdict = authorise({ collection: "news", isHq: false, adminLeagues: ["air"] });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /results and teams/);
});

test("a league admin posting to their only league needs no league named", () => {
  const verdict = authorise({ collection: "results", isHq: false, adminLeagues: ["air"] });
  assert.equal(verdict.allowed, true);
  assert.equal(verdict.league, "air");
});

test("a league admin may not post for someone else's league", () => {
  const verdict = authorise({
    collection: "results",
    isHq: false,
    adminLeagues: ["air"],
    requestedLeague: "sports",
  });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /do not administer/);
});

test("an admin of several leagues must say which one", () => {
  const verdict = authorise({
    collection: "results",
    isHq: false,
    adminLeagues: ["air", "youth"],
  });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /Say which league/);
});

test("an unknown collection is refused even for HQ", () => {
  const verdict = authorise({ collection: "invoices", isHq: true });
  assert.equal(verdict.allowed, false);
});
