# FIRA Open Source Website Platform

The open-source website platform for the **Federation of International
Robot-sport Association (FIRA)** and its national federations.

This repository replaces the WordPress site at
[firaworldcup.org](https://firaworldcup.org) with a static, Git-based setup so
that HQ members can publish content without touching code, and so that any
country or event can stand up its own branded site from the same foundation.

## Get involved

| I want to… | Start here |
|---|---|
| Publish news, events, league rules or committee members | [Content guide](docs/content-guide.md) — no code needed, everything is a form at `/admin` |
| Fix a bug, improve the design or add a feature | [Contributing](CONTRIBUTING.md) |
| Understand the design language before changing a component | [Design guidelines](docs/design-guidelines.md) |
| Start a site for my national committee | [Site template](sites/_template/README.md) |
| Report a problem or suggest something | [Open an issue](../../issues/new/choose) |

## Quick start

Requires **Node 22.12+** (`nvm use` reads `.nvmrc`).

```bash
npm ci
npm run dev -w @fira/site-global      # http://localhost:4321
npm run dev -w @fira/site-iran        # the Persian, right-to-left site
npm test                              # Worker unit tests
npm run build -w @fira/site-global    # what CI and the deploy run
```

## Status

Phases 1–6 are built. The global site and the Iran national committee's site
both render from the same shared package, HQ can edit content and the menu at
`/admin`, and the Telegram and email intake Workers are written and tested but
not yet deployed — both need credentials only you can create.

| Phase | What | State |
|-------|------|-------|
| 1 | Export WordPress content to Markdown | done |
| 2 | Shared design system (`packages/ui`, `packages/theme`) | done |
| 3 | Build the global site | done |
| 4 | Sveltia CMS + GitHub login for HQ editors | built; needs OAuth credentials |
| 5 | Telegram bot and trusted-email intake | built; needs deploying |
| 6 | First country site | done — [sites/iran](sites/iran) |
| 7 | DNS cutover | not started |

## Layout

```
packages/ui         Shared Astro components (news cards, event lists, hero…)
packages/theme      Design tokens — colours, type, spacing — as CSS variables
packages/site-core  The pages every site shares, injected at build time
sites/global        firaworldcup.org
sites/iran          iran.firaworldcup.org — Persian, right-to-left
sites/_template     Notes for starting a new country or event site
tools/wp-export     One-off WordPress → Markdown migration
workers/            Cloudflare Workers: Telegram bot, trusted-email intake
docs/               Content guide for editors, design guidelines
```

Every site under `sites/` deploys as its own Cloudflare Pages project but
shares the design system *and its pages*, so a new country site means a config
file and its content — not a copy of the code. `sites/iran` is four files plus
Markdown; the news, events, league and category routes are all injected by
`@fira/site-core`, and any of them can be overridden by creating a file at the
same path.

### Language

A site's `locale` drives everything else: `dir="rtl"` for right-to-left
scripts, the matching webfont (and only that webfont — the global site ships
no Persian glyphs), translated interface strings, and the locale's own
calendar. The Iran site shows ۲۶ تیر ۱۴۰۵ where the global one shows 17 July
2026, from the same date in the same Markdown field.

## Editing the site

HQ edits at **`/admin`** — a form-based editor over the same Markdown files, so
nobody needs to touch Git or Markdown directly. Saving commits straight to
`main`, and the site rebuilds.

The **menu is content, not code**: its full three-level structure — sections,
the categories inside them, the leagues inside those — is edited under *Site
settings*, alongside the brand colours and social links. Note that Sveltia
writes back only the fields the config declares, so a key the site reads must
also appear in `config.yml` or it is dropped the first time an editor saves.

Each site has its own editor and its own config. The Iran committee's is at
[`sites/iran/public/admin/config.yml`](sites/iran/public/admin/config.yml),
with Persian field labels — the field *names* stay English because they are the
frontmatter keys the schemas validate. Both sites sign in through the same
endpoint on the global site.

In local development the editor is at `/admin/index.html`; the bare `/admin/`
only resolves once deployed, because Astro's dev server does not serve
directory indexes out of `public/`.

Sign-in uses GitHub, through a small function in [`sites/global/api/cms-auth`](sites/global/api/cms-auth)
that Vercel deploys with the site. It needs a GitHub OAuth app and two
environment variables set once; until then the editor loads but cannot log
in — see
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
  events; a category admin posts results and teams for the leagues inside their
  category, keyed on `admin.telegram_id` in that category's file.
- [`workers/email-intake`](workers/email-intake/README.md) — mail to an intake
  address becomes a news entry on the site that address belongs to, filed by
  `[Category] [League]` tags in the subject, and the sender gets a reply with
  the link. HQ addresses publish directly; others (league chairs, committees)
  open a pull request for HQ to review.

Only news publishes immediately (and from email, only for HQ's own senders).
Events, results and teams arrive as drafts, because a message cannot carry a
date range or a squad list; someone finishes them at `/admin`.

> Read the email worker's README before adding an address to its allowlist. It
> matches the *envelope* sender rather than the `From:` header, and the reason
> matters: an allowlist checked against `From:` would stop nobody.

```bash
npm test          # authorisation and sender-verification rules
```

## Country flags

Flags come from [flagcdn.com](https://flagcdn.com) — 451 bytes for a flag at
the size the site uses, so a page full of them costs less than one photograph.
Country is free text in the content, so
[`packages/ui/src/countries.ts`](packages/ui/src/countries.ts) maps what people
actually write: both "Brazil" and "Brasil" appear, both "Korea" and "South
Korea", and the Iran site writes "ایران". An unrecognised name renders **no**
flag rather than a guessed one — the wrong country beside someone's name is
worse than none — and "World-Wide" and "Multi-nation" are listed as
deliberately flagless.

The source is per-site (`flagBase` in the site settings). That matters for a
national committee whose audience may not reach a given CDN reliably: the
whole set the sites use is about 20 files and a few kilobytes, so self-hosting
is a config change, not a project.

## Deploying

Each site is its own Cloudflare Pages project, so each gets its own domain and
its own build. Create them in the Cloudflare dashboard with:

| | Global | Iran |
|---|---|---|
| Build command | `npm run build -w @fira/site-global` | `npm run build -w @fira/site-iran` |
| Output directory | `sites/global/dist` | `sites/iran/dist` |
| Custom domain | `firaworldcup.org` | `iran.firaworldcup.org` |

Leave the root directory as the repository root — the build is a workspace
command and needs the whole monorepo. Astro 7 requires **Node 22.12 or
newer**; `.nvmrc` pins it, which Cloudflare's build image reads, and CI pins
the same major.

Cloudflare Pages is not incidental here. The 25 old WordPress league URLs are
served as real **301s** from a generated `_redirects` file, which Pages
evaluates ahead of static assets; GitHub Pages ignores that file and would
leave them as meta-refresh pages that carry no search ranking. The intake
Workers already run on Cloudflare, so it is also one account rather than two.

firaworldcup.org itself is currently served by **Vercel**, whose project has
`sites/global` as its Root Directory. Vercel ignores `_redirects`, so the same map is also written
to [`sites/global/vercel.json`](sites/global/vercel.json), which Vercel reads before it builds — that
file is committed, not generated during the build. After changing
`sites/global/src/redirects.mjs` (or renaming a migrated entry), run
`npm run redirects -w @fira/site-global` and commit the result; the global
build fails until you do.

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) does not deploy. It runs
the tests, builds both sites, and fails if any redirect points at a page that
no longer exists.

## Content

Content lives as Markdown with YAML frontmatter under
`sites/<site>/src/content/`:

| Collection | Holds |
|------------|-------|
| `news/` | Announcements and articles |
| `events/` | World cups, regional events, camps |
| `categories/` | The four FIRA categories: Challenge, Air, Sports, Youth |
| `leagues/` | The competitions inside a category — HuroCup, Autonomous Cars… |
| `results/` | Standings, tied to a league and an event |
| `teams/` | Registered teams, tied to one or more leagues |
| `pages/` | About, Research, Education, Info |
| `people/` | Committee members — one file per appointment |

### Categories and leagues

A **category** is one of FIRA's four competition areas. A **league** is an
individual competition inside one — Autonomous Cars is a league within
Challenge, HuroCup one within Sports. URLs mirror that:
`/categories/sports/hurocup`.

Rules exist at both levels: a category may publish general rules, and a league
its own rulebook, as a PDF, a Google Docs link, or Markdown written inline. A
league without its own falls back to its category's, labelled as inherited,
and then to the latest RoboWorld Cup's per-division rulebooks from AVIS Events.
Rules are the first section of a league page, shown as document cards — a
Markdown list of links is read as groups of documents (see the
[content guide](docs/content-guide.md#league-rules) for the format).

Each league page also shows its **technical committee** — chair, co-chairs and
members, from the `people` collection entries whose `league` is that league —
with the category's general chairs beneath.

Each **category** names an admin, who is authorised to post results and teams
for any league inside it.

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

- 49 entries and 19 pages, from 428 media files (199 MB on disk). Sixteen of
  those entries turned out to be league descriptions rather than news, and now
  live in the `leagues` collection — leaving 33 genuine news items.
- Divi and Divi Supreme page-builder markup stripped; headings held in module
  attributes were recovered rather than dropped
- Media rehosted locally, including gallery images that WordPress never
  registered as attachments
- Internal links rewritten to their new paths, and the old WordPress league
  URLs kept alive as 301s (see `src/redirects.mjs`)

### What the page builder destroyed

Divi stored structured content inside module attributes. Stripping that markup
recovered the words but lost the structure, so two pages arrived as walls of
`# Heading` lines — one heading per table cell, one per person's name. Both
have since been rebuilt as data:

- **Committee members** are now the `people` collection, rendered at
  `/organization`. The portraits had been downloaded but attached to nobody;
  they were re-paired by reading each image's own caption off the live page.
- **The competition history** — all 31 events back to MiroSot '96 — is now
  `src/data/past-events.json`, rendered as a table at `/past-events`. They are
  deliberately not event entries: most carry a title, a span of days and a
  city, with no poster or report to hang a page on.

Still outstanding:

- `pages/upcoming-event` and `pages/videos` were pure page-builder layouts with
  no text of their own, so they came out empty and must be rebuilt.
- 16 links point at `/upload/images/…` paths that already return 404 on the
  live WordPress site. They are left as-is and listed in the migration report.

## Media

Images live in the repository under `sites/<site>/public/uploads/` (~72 MB).

The 17 video files the old site used (~127 MB) are **not** committed. They are
undiffable binaries that every clone would carry forever, and removing them
later would mean rewriting history. `npm run wp:export` downloads them to the
same directory, where `.gitignore` keeps them local; they will be served from
object storage and linked from the site instead.

## Contributing

Contributions from across the FIRA community are welcome — see
[CONTRIBUTING.md](CONTRIBUTING.md) for setup, conventions and the pull request
checklist.

## Licence

MIT — see [LICENSE](LICENSE).
