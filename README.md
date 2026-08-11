# FIRA Open Source Website Platform

The open-source website platform for the **Federation of International
Robot-sport Association (FIRA)** and its national federations.

This repository replaces the WordPress site at
[firaworldcup.org](https://firaworldcup.org) with a static, Git-based setup so
that HQ members can publish content without touching code, and so that any
country or event can stand up its own branded site from the same foundation.

## Status

Phase 1 of 7 — **content migration** — is complete. The WordPress content has
been exported to Markdown; the Astro site that renders it is not built yet.

| Phase | What | State |
|-------|------|-------|
| 1 | Export WordPress content to Markdown | done |
| 2 | Shared design system (`packages/ui`, `packages/theme`) | done |
| 3 | Build the global site | done |
| 4 | Sveltia CMS + GitHub login for HQ editors | built; needs OAuth credentials |
| 5 | Telegram bot and trusted-email intake | built; needs deploying |
| 6 | First country site | not started |
| 7 | DNS cutover | not started |

## Layout

```
packages/ui        Shared Astro components (news cards, event lists, hero…)
packages/theme     Design tokens — colours, type, spacing — as CSS variables
sites/global       firaworldcup.org
sites/_template    Starting point for a new country or event site
tools/wp-export    One-off WordPress → Markdown migration
workers/           Cloudflare Workers: Telegram bot, trusted-email intake
```

Every site under `sites/` deploys as its own Cloudflare Pages project but
shares the design system, so a new country site means filling in a config file
rather than writing code.

## Editing the site

HQ edits at **`/admin`** — a form-based editor over the same Markdown files, so
nobody needs to touch Git or Markdown directly. Saving commits straight to
`main`, and the site rebuilds.

Sign-in uses GitHub, which needs an OAuth worker deployed once. Until that is
done the editor loads but cannot log in — see
[`workers/cms-auth/README.md`](workers/cms-auth/README.md), which also covers
running the editor against a local checkout with no GitHub account at all.

The editor's field definitions in
[`public/admin/config.yml`](sites/global/public/admin/config.yml) must stay in
step with the schemas in
[`src/content.config.ts`](sites/global/src/content.config.ts): the CMS will
save an entry the build then rejects. `npm run build` validates the config
against Sveltia's own JSON schema first, so a mistyped widget fails loudly
rather than silently vanishing from the form.

The editor itself is served from this site rather than a CDN and pinned in
`package.json`. Sveltia ships new versions most days; the pin means HQ never
finds a changed editor one morning. Upgrade deliberately:

```bash
npm i -w @fira/site-global -D @sveltia/cms@<version>
```

## Posting from Telegram and email

Two Cloudflare Workers let trusted people publish without opening the editor.
Both commit straight to `main`, and both resolve who the sender is themselves
rather than believing what the message says.

- [`workers/telegram-bot`](workers/telegram-bot/README.md) — HQ posts news and
  events; a league admin posts results and teams for their own league, keyed on
  `admin.telegram_id` in that league's file.
- [`workers/email-intake`](workers/email-intake/README.md) — mail to an intake
  address becomes a news entry.

Only news publishes immediately. Events, results and teams arrive as drafts,
because a message cannot carry a date range or a squad list; someone finishes
them at `/admin`.

> Read the email worker's README before adding an address to its allowlist. It
> matches the *envelope* sender rather than the `From:` header, and the reason
> matters: an allowlist checked against `From:` would stop nobody.

```bash
npm test          # authorisation and sender-verification rules
```

## Content

Content lives as Markdown with YAML frontmatter under
`sites/<site>/src/content/`:

| Collection | Holds |
|------------|-------|
| `news/` | Announcements and articles |
| `events/` | World cups, regional events, camps |
| `leagues/` | Challenge, Air, Sports, Youth, Simulation |
| `results/` | Standings, tied to a league and an event |
| `teams/` | Registered teams, tied to one or more leagues |
| `pages/` | About, Organization, Research, Education, Info |

Each league names an admin who is authorised to post that league's results and
teams, and carries its rules as a PDF, inline Markdown, or a Google Docs link.

## Running the migration

The exporter is idempotent — it overwrites the generated Markdown but keeps
already-downloaded media, so it is safe to re-run while tuning the conversion.

```bash
npm install
npm run wp:export
```

Useful flags:

| Flag | Effect |
|------|--------|
| `--dry-run` | Convert and report without writing anything |
| `--skip-media` | Skip the ~200 MB media download |
| `--no-cache` | Re-fetch from the REST API instead of the local cache |

Video files are downloaded but deliberately **not** committed — see
[Media](#media) below.

### What the last run produced

- 49 news entries, 19 pages, 428 media files (199 MB on disk)
- Divi and Divi Supreme page-builder markup stripped; headings held in module
  attributes were recovered rather than dropped
- Media rehosted locally, including gallery images that WordPress never
  registered as attachments
- Internal links rewritten to their new paths

Two things need a human:

- `pages/upcoming-event` and `pages/videos` were pure page-builder layouts with
  no text of their own, so they came out empty and must be rebuilt.
- 18 links point at `/upload/images/…` paths that already return 404 on the
  live WordPress site. They are left as-is and listed in the migration report.

## Media

Images live in the repository under `sites/<site>/public/uploads/` (~72 MB).

The 17 video files the old site used (~127 MB) are **not** committed. They are
undiffable binaries that every clone would carry forever, and removing them
later would mean rewriting history. `npm run wp:export` downloads them to the
same directory, where `.gitignore` keeps them local; they will be served from
object storage and linked from the site instead.

## Licence

MIT — see [LICENSE](LICENSE).
