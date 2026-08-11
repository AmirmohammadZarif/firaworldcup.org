# Email intake worker

Mail sent to the intake address from a trusted sender becomes a news entry
committed to `main`. Subject is the headline, the body is the article, and an
attached image becomes the cover.

Quoted reply chains and signatures below an `On … wrote:` line are dropped, so
forwarding a thread does not publish its whole history.

## How a sender is trusted — read this before adding an address

The allowlist is matched against the **envelope sender**, not the `From:`
header.

That distinction is the whole security of this Worker. `From:` is free text —
anyone can put `chair@firaworldcup.org` in it and send from their own server,
and the message may still pass SPF and DKIM, because those authenticate the
envelope sender and the signing domain, not the line a reader sees. An
allowlist checked against `From:` would stop nobody.

So the Worker:

1. matches the envelope sender — the address Cloudflare authenticated with SPF
   before this code ran — against `TRUSTED_SENDERS`;
2. refuses the message if the `From:` header disagrees with it, which is what
   a forgery looks like;
3. refuses it if an `Authentication-Results` header reports a failure.

Cloudflare Email Routing has already rejected anything failing both SPF and
DKIM, and anything failing the sender's own DMARC policy, before the Worker
runs.

**The residual risk is the sender's own mailbox.** Anyone who can send mail as
an allowlisted address can publish to the site without review — a compromised
account, or a colleague at the same keyboard. Prefer addresses at domains that
publish a DMARC policy, and keep the list short.

## Deploying

```bash
cd workers/email-intake
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN      # fine-grained, Contents: read+write
npx wrangler secret put TRUSTED_SENDERS   # chair@firaworldcup.org,press@firaworldcup.org
```

Then route mail to it: **Cloudflare dashboard → Email → Email Routing →
Routes**, add an address such as `news@firaworldcup.org` and set its action to
**Send to a Worker → fira-email-intake**.

Email Routing must be enabled on the domain first, which means Cloudflare has
to be handling its DNS and the MX records it adds must be in place.

## Testing before going live

There is no way to fake an inbound message to a deployed Email Worker, so the
part that can be tested off-line is the part that decides who is trusted:

```bash
npm test -w @fira/email-intake
```

Those cover both forgery directions — a real allowlisted account displaying
someone else as the author, and a stranger writing an allowlisted address into
`From:`.

For a live check, send from an allowlisted address and watch:

```bash
npx wrangler tail fira-email-intake
```

A refused message is logged with its reason and bounced with a generic notice
that does not reveal who is on the list.
