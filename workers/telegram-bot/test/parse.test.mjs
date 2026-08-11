import { strict as assert } from "node:assert";
import { test } from "node:test";

import { parseCommand, timingSafeEqual } from "../src/index.mjs";

test("a plain message is news", () => {
  const parsed = parseCommand("Registration opens today\nDetails follow.");
  assert.equal(parsed.collection, "news");
  assert.equal(parsed.requestedLeague, null);
  assert.equal(parsed.rest, "Registration opens today\nDetails follow.");
});

test("a command selects the collection and is stripped from the text", () => {
  const parsed = parseCommand("/event Asia Cup 2027\nNamwon, Korea");
  assert.equal(parsed.collection, "events");
  assert.equal(parsed.rest, "Asia Cup 2027\nNamwon, Korea");
});

test("a league can follow the command", () => {
  const parsed = parseCommand("/result air Drone race finals\n1. Team Alpha");
  assert.equal(parsed.collection, "results");
  assert.equal(parsed.requestedLeague, "air");
  assert.equal(parsed.rest, "Drone race finals\n1. Team Alpha");
});

test("a league name is only taken when it really is one", () => {
  // "Airbus" starts with "air" but is the headline, not a league.
  const parsed = parseCommand("/news Airbus joins as a sponsor");
  assert.equal(parsed.requestedLeague, null);
  assert.equal(parsed.rest, "Airbus joins as a sponsor");
});

test("a group-style command with the bot username still parses", () => {
  const parsed = parseCommand("/news@fira_bot Something happened");
  assert.equal(parsed.collection, "news");
  assert.equal(parsed.rest, "Something happened");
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
