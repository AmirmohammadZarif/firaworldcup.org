import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  extractAddress,
  parseAllowlist,
  parseAuthenticationResults,
  verifySender,
} from "../src/sender.mjs";

const allowlist = parseAllowlist("chair@firaworldcup.org, press@firaworldcup.org");

const check = (overrides) =>
  verifySender({
    envelopeFrom: "chair@firaworldcup.org",
    headerFrom: "Chair <chair@firaworldcup.org>",
    authResults: "mx.cloudflare.net; dmarc=pass; spf=pass; dkim=pass",
    allowlist,
    ...overrides,
  });

test("parseAllowlist normalises case and ignores non-addresses", () => {
  const list = parseAllowlist("A@B.org,  nonsense , c@d.org");
  assert.deepEqual([...list].sort(), ["a@b.org", "c@d.org"]);
});

test("extractAddress handles both display-name and bare forms", () => {
  assert.equal(extractAddress("Chair <chair@firaworldcup.org>"), "chair@firaworldcup.org");
  assert.equal(extractAddress("chair@firaworldcup.org"), "chair@firaworldcup.org");
  assert.equal(extractAddress("not an address"), null);
  assert.equal(extractAddress(""), null);
});

test("parseAuthenticationResults reads each verdict", () => {
  const results = parseAuthenticationResults("mx; dmarc=pass; spf=fail; dkim=none");
  assert.deepEqual(results, { dmarc: "pass", spf: "fail", dkim: "none" });
});

test("a passing verdict wins over another signature that failed", () => {
  const results = parseAuthenticationResults("mx; dkim=fail header.d=a; dkim=pass header.d=b");
  assert.equal(results.dkim, "pass");
});

test("an allowlisted, authenticated sender is accepted", () => {
  const verdict = check({});
  assert.equal(verdict.allowed, true);
  assert.equal(verdict.sender, "chair@firaworldcup.org");
});

test("a sender who is not on the allowlist is refused", () => {
  const verdict = check({
    envelopeFrom: "stranger@example.com",
    headerFrom: "stranger@example.com",
  });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /not on the allowlist/);
});

test("a forged From is refused even when the envelope is allowlisted", () => {
  // This is the attack the envelope check exists for: mail genuinely sent from
  // an allowlisted account but displaying somebody else as the author.
  const verdict = check({ headerFrom: "Chair <chair@example.com>" });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /does not match authenticated sender/);
});

test("a forged envelope claiming an allowlisted From is refused", () => {
  // The reverse: an attacker sends from their own domain but writes an
  // allowlisted address into the From header, which is trivial to do.
  const verdict = check({
    envelopeFrom: "attacker@evil.example",
    headerFrom: "Chair <chair@firaworldcup.org>",
  });
  assert.equal(verdict.allowed, false);
  assert.match(verdict.reason, /not on the allowlist/);
});

test("a failing authentication verdict is refused", () => {
  for (const results of [
    "mx; dmarc=fail; spf=pass; dkim=pass",
    "mx; dmarc=pass; spf=softfail; dkim=pass",
    "mx; dkim=permerror",
  ]) {
    assert.equal(check({ authResults: results }).allowed, false, results);
  }
});

test("verdicts that assert nothing are not treated as failures", () => {
  // A sender with no DMARC record yields dmarc=none. Cloudflare has already
  // required SPF or DKIM to pass, so this is not by itself a forgery.
  assert.equal(check({ authResults: "mx; dmarc=none; spf=pass; dkim=none" }).allowed, true);
  assert.equal(check({ authResults: "mx; spf=neutral; dkim=pass" }).allowed, true);
});

test("a missing Authentication-Results header does not by itself pass or fail", () => {
  assert.equal(check({ authResults: null }).allowed, true);
});

test("a message with no envelope sender is refused", () => {
  assert.equal(check({ envelopeFrom: "" }).allowed, false);
  assert.equal(check({ envelopeFrom: null }).allowed, false);
});

test("an empty allowlist accepts nobody", () => {
  const verdict = verifySender({
    envelopeFrom: "chair@firaworldcup.org",
    headerFrom: "chair@firaworldcup.org",
    authResults: "mx; dmarc=pass",
    allowlist: parseAllowlist(""),
  });
  assert.equal(verdict.allowed, false);
});
