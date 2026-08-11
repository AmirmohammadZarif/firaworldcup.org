# Telegram intake worker

Turns a Telegram message from someone on the allowlist into a content file
committed to `main`. The site then rebuilds on its own.

## What senders can do

| Command | Writes to | Who |
|---|---|---|
| *(no command)* or `/news` | `news/` | HQ |
| `/event` | `events/` | HQ |
| `/result <league>` | `results/` | HQ, or that league's admin |
| `/team <league>` | `teams/` | HQ, or that league's admin |

The first line becomes the headline and the rest becomes the body. An attached
photo becomes the cover image. `/help` prints this in the chat.

An admin of exactly one league can leave the league out — there is nothing to
disambiguate. An admin of several must name it, or the entry could land under
the wrong league.

Events, results and teams are saved as **drafts**, because a chat message
cannot carry a date range, an event reference, or a squad list. They stay off
the site until someone completes them at `/admin`. News is published directly.

## Who is trusted

Two tiers, resolved by the Worker itself — never from anything the message
claims:

- **HQ** — the `HQ_TELEGRAM_IDS` secret, a comma-separated list of Telegram
  user ids.
- **League admins** — `admin.telegram_id` in that league's own file under
  `sites/global/src/content/leagues/`. Handing a league to someone new is an
  edit in the CMS, not a redeploy.

To find a user id, have the person message [@userinfobot](https://t.me/userinfobot).

## Deploying

```bash
cd workers/telegram-bot
npx wrangler deploy
```

Then set the secrets. Never put these in `wrangler.toml` — it is committed.

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN       # from @BotFather
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET  # see below
npx wrangler secret put GITHUB_TOKEN             # see below
npx wrangler secret put HQ_TELEGRAM_IDS          # e.g. 12345678,87654321
```

**`TELEGRAM_WEBHOOK_SECRET`** — generate a random one. Only `A-Z a-z 0-9 _ -`,
1–256 characters:

```bash
openssl rand -hex 32
```

**`GITHUB_TOKEN`** — a fine-grained personal access token limited to this one
repository, with **Contents: read and write** and nothing else. It can rewrite
the site, so give it no other permission and no other repository.

### Registering the webhook

The same secret goes to Telegram, which then sends it back on every request as
`X-Telegram-Bot-Api-Secret-Token`. The Worker rejects anything without it —
otherwise anyone who found the URL could post as the bot.

```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://fira-telegram-intake.<subdomain>.workers.dev",
    "secret_token": "<TELEGRAM_WEBHOOK_SECRET>",
    "allowed_updates": ["message", "channel_post"]
  }'
```

Check it took:

```bash
curl "https://api.telegram.org/bot<BOT_TOKEN>/getWebhookInfo"
```

## Notes

The Worker always answers `200`, even when it refuses a message. Telegram
retries anything else, so a single malformed message would otherwise be
redelivered forever. Refusals are reported into the chat instead.

Everything one message produces — the entry and its image — goes into a single
commit, so the site rebuilds once rather than once per file.

## Tests

```bash
npm test -w @fira/telegram-intake
npm test -w @fira/worker-shared
```

The authorisation rules are covered in `@fira/worker-shared`, including the
cases that matter: an admin cannot post for another league, and cannot post
news at all.
