/**
 * Deciding whether an email really came from who it says.
 *
 * The `From:` header is free text. Anyone can put `chair@firaworldcup.org` in
 * it, and plenty of mail with a forged From passes SPF and DKIM — because
 * those check the *envelope* sender and the signing domain, not the header a
 * reader sees. Allowlisting the From header would therefore be no security at
 * all, on a mailbox that publishes straight to a public website.
 *
 * So the allowlist is matched against the envelope sender, which is the
 * address Cloudflare authenticated with SPF before this Worker ever ran, and
 * the header From is additionally required to agree with it. Where an
 * Authentication-Results header is present, a failing verdict rejects the
 * message outright.
 */

/** Parse a comma or newline separated allowlist. Addresses are case-insensitive. */
export function parseAllowlist(value) {
  return new Set(
    String(value ?? "")
      .split(/[,\s]+/)
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.includes("@")),
  );
}

/** Pull the bare address out of `Name <a@b.c>` or `a@b.c`. */
export function extractAddress(headerValue) {
  if (!headerValue) return null;
  const angled = /<([^>]+)>/.exec(headerValue);
  const raw = (angled ? angled[1] : headerValue).trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : null;
}

/**
 * Read the verdicts out of an Authentication-Results header.
 * Returns e.g. `{ dmarc: "pass", spf: "pass", dkim: "fail" }`.
 */
export function parseAuthenticationResults(headerValue) {
  const results = {};
  for (const [, method, verdict] of String(headerValue ?? "").matchAll(
    /\b(dmarc|spf|dkim)=(\w+)/gi,
  )) {
    // Keep the strongest verdict seen: a message can carry several dkim
    // signatures, and one failing does not undo a passing one.
    const key = method.toLowerCase();
    const value = verdict.toLowerCase();
    if (results[key] !== "pass") results[key] = value;
  }
  return results;
}

/**
 * @param {object} args
 * @param {string} args.envelopeFrom  message.from — SPF-checked by Cloudflare
 * @param {string} [args.headerFrom]  the From: header
 * @param {string} [args.authResults] the Authentication-Results header
 * @param {Set<string>} args.allowlist
 * @returns {{allowed: boolean, reason?: string, sender?: string}}
 */
export function verifySender({ envelopeFrom, headerFrom, authResults, allowlist }) {
  const envelope = extractAddress(envelopeFrom);
  if (!envelope) return { allowed: false, reason: "no usable envelope sender" };

  if (!allowlist.has(envelope)) {
    return { allowed: false, reason: `envelope sender ${envelope} is not on the allowlist` };
  }

  // A message whose visible From differs from the authenticated sender is
  // exactly what a forgery looks like, so it is refused even though the
  // envelope is allowlisted.
  const header = extractAddress(headerFrom);
  if (header && header !== envelope) {
    return {
      allowed: false,
      reason: `From header ${header} does not match authenticated sender ${envelope}`,
    };
  }

  const verdicts = parseAuthenticationResults(authResults);
  for (const method of ["dmarc", "spf", "dkim"]) {
    const verdict = verdicts[method];
    // `none`/`neutral` mean "not asserted", which is not a failure.
    if (verdict && ["fail", "softfail", "temperror", "permerror"].includes(verdict)) {
      return { allowed: false, reason: `${method} ${verdict} for ${envelope}` };
    }
  }

  return { allowed: true, sender: envelope };
}
