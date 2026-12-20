# Email intake worker

Registered FIRA editors post news by sending an email. The subject is the
headline, the body is the article, attached images become the cover and a
gallery — and the sender gets a **reply** saying exactly what happened, with a
link.

```
  chair@… ──email──▶ news@intake.firaworldcup.org
                         │  Cloudflare Email Routing: SPF / DKIM / DMARC
                         ▼
                   fira-email-intake (this Worker)
                         │  1. is the sender registered?    → no: bounce
                         │  2. which site? (by the address)  news@ → global, iran@ → Iran
                         │  3. tags in the subject → categories, leagues, [draft], [review]
                         │  4. body, images, update-or-new
                         ▼
        TRUSTED_SENDERS ──▶ commit to main ──▶ site rebuilds, live in ~2 min
        REVIEW_SENDERS  ──▶ pull request    ──▶ preview build → HQ merges
                         │
                         ▼
                   reply to the sender: link to the page / draft / review
```

## For senders

The full guide for editors is in the
[content guide](../../docs/content-guide.md#posting-by-email). In short:

| Part of the email | Becomes |
|---|---|
| Subject | The headline |
| `[Sports] [HuroCup]` at the start of the subject | Files it under that category and league |
| `[draft]` in the subject | Saved, not published — finish it in `/admin` |
| `[review]` in the subject | Sent to HQ as a pull request instead of published |
| Body | The article. Links work. Quoted replies and anything after a `-- ` signature line are dropped. |
| First image | The cover. Posters are shown whole. |
| Other images (up to 6) | Added to the end of the article |
| Same subject again, same day, same sender | **Replaces** the earlier post — how to fix a typo |
| Subject `help` | A reply with these instructions |

Images under 15 KB are ignored (signature logos and social icons), as are
images over 8 MB; the reply says when an image was left out.

## Who can post

Two secret lists, both matched against the **envelope sender**:

| Secret | Their posts | Who belongs on it |
|---|---|---|
| `TRUSTED_SENDERS` | Publish directly to `main` | HQ, the press office — a few people |
| `REVIEW_SENDERS` | Open a pull request; HQ checks the preview and merges | League chairs, category admins, national committee members |

Anyone on either list can choose review for one post with `[review]`.

### Why the envelope sender — read this before adding an address

`From:` is free text — anyone can put `chair@firaworldcup.org` in it and send
from their own server, and the message may still pass SPF and DKIM, because
those authenticate the envelope sender and the signing domain, not the line a
reader sees. An allowlist checked against `From:` would stop nobody.

So the Worker ([`src/sender.mjs`](src/sender.mjs)):

1. matches the envelope sender — the address Cloudflare authenticated with SPF
   before this code ran — against the two lists;
2. refuses the message if the `From:` header disagrees with it, which is what
   a forgery looks like;
3. refuses it if an `Authentication-Results` header reports a failure.

Cloudflare Email Routing has already rejected anything failing both SPF and
DKIM, and anything failing the sender's own DMARC policy, before the Worker
runs. A refused message is bounced with a generic notice that does not reveal
who is on the list.

**The residual risk is the sender's own mailbox.** Anyone who can send mail as
a `TRUSTED_SENDERS` address can publish without review. Keep that list short,
prefer addresses at domains that publish a DMARC policy, and put everyone else
on `REVIEW_SENDERS` — their worst case is a pull request HQ closes.

The Worker also ignores automatic mail (out-of-office replies, mailing-list
copies), so it never publishes an auto-responder or starts a reply loop.

## Sites

`ROUTES` in [`wrangler.toml`](wrangler.toml) maps the address an email was
sent **to** onto a site, by its local part:

```toml
ROUTES = '''
{
  "news": { "site": "global", "url": "https://firaworldcup.org" },
  "iran": { "site": "iran", "url": "https://iran.firaworldcup.org", "categories": false }
}
'''
```

`site` is the folder under `sites/`; `url` is used for the links in replies;
`categories: false` for a site whose news is not filed under categories. An
address that matches no route goes to the first one. A new national committee
is one line here and one route in the Cloudflare dashboard.

League tags are checked against that site's `src/content/leagues/` before
anything is written: an entry referencing a league that does not exist would
fail the schema and stop the whole site building, so an unknown tag is dropped
and reported in the reply instead.

## Deploying

Someone with access to the Cloudflare account and the GitHub repository does
this once.

### 1. A GitHub token

<https://github.com/settings/personal-access-tokens/new> → **Fine-grained**,
repository access **only this repository**, permissions:

- **Contents**: Read and write — to commit posts
- **Pull requests**: Read and write — to open review pull requests

### 2. Deploy and set the secrets

```bash
cd workers/email-intake
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put TRUSTED_SENDERS   # hq@…, press@…
npx wrangler secret put REVIEW_SENDERS    # league chairs, committees (optional)
```

Changing a list later is the same `secret put` command; no redeploy needed.

### 3. Route mail to it — on a subdomain

Email Routing needs the domain's DNS on Cloudflare and **replaces the MX
records** of the domain it is enabled on. `firaworldcup.org` already receives
mail (the Iran committee's registration address, for one), so enabling it on
the bare domain would redirect all of that.

Use a subdomain instead, which leaves existing mail untouched:

1. Cloudflare dashboard → the `firaworldcup.org` zone → **Email → Email
   Routing → Settings**, and add the subdomain **`intake.firaworldcup.org`**.
   Cloudflare adds MX and SPF records for the subdomain only; check the DNS
   records it proposes touch nothing on the bare domain before confirming.
2. **Routing rules → Create address**: `news@intake.firaworldcup.org` →
   action **Send to a Worker** → `fira-email-intake`. Repeat for
   `iran@intake.firaworldcup.org`.

If the domain's DNS is not on Cloudflare yet, that move comes first — talk to
whoever runs the domain's DNS and mail before changing anything.

### 4. Try it

```bash
npx wrangler tail fira-email-intake
```

Send `help` from a registered address: you should get the instructions back.
Then send a `[draft]` post and check it appears in `/admin` as a draft.

## Testing

```bash
npm test -w @fira/email-intake
```

Covers sender verification (both forgery directions), subject tags, label
resolution, body cleanup, image selection, the generated entry for each site,
update-vs-new naming, and the reply message (threading headers, Persian
encoding). The I/O — GitHub and the reply — lives in
[`src/index.mjs`](src/index.mjs); everything it decides is in
[`src/compose.mjs`](src/compose.mjs) and [`src/mime.mjs`](src/mime.mjs).
