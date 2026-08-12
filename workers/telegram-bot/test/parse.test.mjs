import { strict as assert } from "node:assert";
import { test } from "node:test";

import { parseCommand, timingSafeEqual } from "../src/index.mjs";

test("a plain message is news", () => {
  const parsed = parseCommand("Registration opens today\nDetails follow.");
  assert.equal(parsed.collection, "news");
  assert.equal(parsed.league, null);
  assert.equal(parsed.rest, "Registration opens today\nDetails follow.");
});

test("a command selects the collection and is stripped from the text", () => {
  const parsed = parseCommand("/event Asia Cup 2027\nNamwon, Korea");
  assert.equal(parsed.collection, "events");
  assert.equal(parsed.rest, "Asia Cup 2027\nNamwon, Korea");
});

test("results name the league they belong to", () => {
  const parsed = parseCommand("/result hurocup Final standings\n1. Team Alpha");
  assert.equal(parsed.collection, "results");
  assert.equal(parsed.league, "hurocup");
  assert.equal(parsed.rest, "Final standings\n1. Team Alpha");
});

test("teams name a league too", () => {
  const parsed = parseCommand("/team autonomous-race Team Alpha\nFrom Tehran");
  assert.equal(parsed.collection, "teams");
  assert.equal(parsed.league, "autonomous-race");
  assert.equal(parsed.rest, "Team Alpha\nFrom Tehran");
});

test("news never has its first word eaten as a league", () => {
  // The league is only read for collections that have one, so a headline
  // beginning with a word that looks like a slug survives intact.
  const parsed = parseCommand("/news Airbus joins as a sponsor");
  assert.equal(parsed.league, null);
  assert.equal(parsed.rest, "Airbus joins as a sponsor");
});

test("a results message with no league is reported rather than guessed", () => {
  const parsed = parseCommand("/result");
  assert.equal(parsed.collection, "results");
  assert.equal(parsed.league, null);
});

test("a group-style command with the bot username still parses", () => {
  const parsed = parseCommand("/news@fira_bot Something happened");
  assert.equal(parsed.collection, "news");
  assert.equal(parsed.rest, "Something happened");
});

test("an event keeps its whole headline", () => {
  const parsed = parseCommand("/event Asia Cup 2027\nNamwon, Korea");
  assert.equal(parsed.collection, "events");
  assert.equal(parsed.league, null);
  assert.equal(parsed.rest, "Asia Cup 2027\nNamwon, Korea");
});

test("an unknown command is reported rather than silently treated as news", () => {
  const parsed = parseCommand("/invoices Pay this");
  assert.equal(parsed.collection, "invoices");
});

test("timingSafeEqual matches identical strings only", () => {
  assert.equal(timingSafeEqual("s3cret", "s3cret"), true);
  assert.equal(timingSafeEqual("s3cret", "s3crey"), false);
  assert.equal(timingSafeEqual("s3cret", "s3cret-longer"), false);
});

test("timingSafeEqual refuses a missing header instead of throwing", () => {
  assert.equal(timingSafeEqual(null, "s3cret"), false);
  assert.equal(timingSafeEqual(undefined, "s3cret"), false);
  assert.equal(timingSafeEqual("s3cret", undefined), false);
});
