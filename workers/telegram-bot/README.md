# Telegram intake worker

Cloudflare Worker that receives the FIRA bot's webhook and turns a message
into a Markdown commit.

Two levels of authorisation, both keyed on the sender's Telegram user id:

- **HQ members** may post news and events.
- **A league admin** may post results and teams for their own league only —
  the id is read from that league's `admin.telegram_id` in
  `sites/global/src/content/leagues/`.

Messages from anyone else are ignored. Trusted senders publish straight to
`main`, so the site rebuilds without a review step.

Added in Phase 5.
