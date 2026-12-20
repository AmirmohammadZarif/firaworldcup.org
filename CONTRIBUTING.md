# Contributing to the FIRA website platform

Thank you for helping. This repository runs [firaworldcup.org](https://firaworldcup.org)
and the sites of FIRA's national committees, and it is built so that the
**FIRA community** — HQ, league chairs, national committees, teams and
volunteer developers — can all improve it.

There are two ways in, depending on what you want to change:

| You want to… | Do this | Guide |
|---|---|---|
| Post news, add an event, update a league's rules or committee | Use the editor at **`/admin`** — no code, no Git | [Content guide](docs/content-guide.md) |
| Fix a bug, improve the design, add a feature, start a country site | Open a pull request | This page |

If you are not sure which one you need, [open an issue](../../issues/new/choose)
and describe what you are trying to do.

---

## 1. Set up

You need **Node 22.12 or newer** (`.nvmrc` pins it — `nvm use` picks it up) and
Git. Nothing else: there is no database and no server to run.

```bash
git clone https://github.com/AmirmohammadZarif/firaworldcup.org.git
cd firaworldcup.org
npm ci                                # install exactly what the lockfile pins
npm run dev -w @fira/site-global      # http://localhost:4321
```

The Iran site runs the same way with `-w @fira/site-iran`. Both read the same
shared packages, so a change in `packages/` shows up in both.

### Everyday commands

| Command | What it does |
|---|---|
| `npm run dev -w @fira/site-global` | Dev server with hot reload |
| `npm run build -w @fira/site-global` | Production build into `sites/global/dist` (also validates the CMS config and redirects first) |
| `npm run preview -w @fira/site-global` | Serve the last build, as it will be deployed |
| `npm test` | Unit tests for the Workers (authorisation, sender checks, message parsing) |
| `node scripts/check-nav.mjs` | After a build: every menu link resolves to a page |
| `npm run tina -w @fira/site-global` | Visual editor trial, see [`sites/global/src/tina`](sites/global/src/tina/README.md) |

## 2. Find your way around

```
packages/theme      Design tokens — colour, type, spacing — as CSS variables
packages/ui         Shared Astro components: header, footer, cards, hero, MediaFrame…
packages/site-core  The pages every site shares (news, events, leagues…), injected at build time
sites/global        firaworldcup.org: its config, Markdown content and front page
sites/iran          iran.firaworldcup.org: Persian, right-to-left, same packages
sites/_template     Notes for starting a new country or event site
workers/            Cloudflare Workers: Telegram bot and trusted-email intake
tools/wp-export     The one-off WordPress → Markdown migration
docs/               Guides: content editing, design guidelines
```

A rule of thumb for where a change belongs:

- **It looks wrong on every site** → `packages/ui` (a component) or
  `packages/theme` (a token).
- **A shared page behaves wrongly** (news, events, categories, leagues,
  organization) → `packages/site-core/src/pages` or `src/components`.
- **One site's content or menu** → that site's `src/content/` or
  `theme.config.json` — usually better done in `/admin`.
- **A new interface word or sentence** → `packages/site-core/src/i18n.ts`, in
  **both** the English and Persian tables (see [Language](#language)).

Each package has its own README with more detail:
[`site-core`](packages/site-core/README.md) ·
[`ui`](packages/ui/README.md) ·
[`theme`](packages/theme/README.md) ·
[site template](sites/_template/README.md).

## 3. Make the change

1. **Open or pick an issue** for anything bigger than a typo, so two people do
   not build the same thing.
2. **Branch from `main`**: `git checkout -b fix-league-rules-mobile`.
3. **Make the change**, following the guidelines below.
4. **Check it** — the same steps CI runs:

   ```bash
   npm test
   npm run build -w @fira/site-global
   npm run build -w @fira/site-iran
   node scripts/check-nav.mjs
   ```

5. **Look at it on a phone width.** Most visitors are on phones. Open the dev
   server, switch your browser's device toolbar to **360px** wide, and check
   every page you touched — see [Mobile](#mobile).
6. **Open a pull request** against `main`. The template asks for a short
   description, screenshots for visual changes (phone and desktop), and the
   checklist below.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the tests,
builds both sites, and checks every menu link and redirect. A pull request
cannot be merged while it fails.

> **Content edits made in `/admin` commit straight to `main`.** If you are
> working on a long-lived branch, rebase on `main` often — HQ may have changed
> a Markdown file you are also touching.

## 4. Guidelines

These are the conventions the existing code follows. Reviewers will ask for
them, so it saves a round trip to know them up front.

### Design and styling

- **Never hard-code a colour, font or size in a component.** Use the tokens in
  [`packages/theme/tokens.css`](packages/theme/tokens.css): `--ink`,
  `--surface`, `--brand-accent`, `--space-m`, `--step-1`… That is what lets a
  national committee reskin the site from `theme.config.json`, and what makes
  dark mode work without per-component code.
- **Category colour is information.** `--category-challenge`, `-air`,
  `-sports`, `-youth` mark a category everywhere it appears. League pages set
  `--hue` to their category's colour; use that rather than a new colour.
- **Write logical CSS** — `margin-inline-start`, `inset-inline-end`,
  `padding-block` — not `left`/`right`. The Iran site is right-to-left and
  gets it for free; a `margin-left` breaks it.
- **Show images through `MediaFrame`** (`@fira/ui/MediaFrame.astro`) wherever
  the picture might be a poster. It reads the image's real shape at build time
  and never crops a poster's text. See the [design guidelines](docs/design-guidelines.md#images-and-posters).
- The full design language — type scale, layout, the Olympic-broadcast
  inspiration — is in [docs/design-guidelines.md](docs/design-guidelines.md).

### Mobile

Every change must work at **320px, 360px and 390px** wide with **no sideways
scrolling**. The usual causes, and their fixes:

| Cause | Fix |
|---|---|
| A grid with a fixed minimum column (`minmax(14rem, …)`) | `minmax(min(14rem, 100%), 1fr)`, or a phone-first single column |
| A flex/grid child with long content | `min-width: 0` on the child |
| A long URL or word in text | `overflow-wrap: anywhere` (Prose already does this) |
| A wide table or row of chips | Its own `overflow-x: auto` container |
| Something hidden on phones that matters (a poster, a rule link) | Re-flow it, don't `display: none` it |

`body` has `overflow-x: hidden`, which **hides** overflow rather than fixing
it — the page looks fine until someone tries to read the clipped text. Check
with the browser's device toolbar, and if in doubt temporarily set
`html, body { overflow-x: visible !important }` to see what is sticking out.

### Content and schemas

- Content schemas live in [`packages/site-core/src/schemas.ts`](packages/site-core/src/schemas.ts)
  and each site's `src/content.config.ts`.
- **The CMS config must match the schema.** If you add, rename or remove a
  frontmatter field, change `sites/<site>/public/admin/config.yml` in the same
  pull request. Sveltia writes back only the fields it declares — a field the
  site reads but the CMS doesn't know about is deleted the first time an editor
  saves. The build validates the config, but cannot catch a missing field.
- **Never break an old URL.** If you rename a page or move a route, add a
  redirect in [`sites/global/src/redirects.mjs`](sites/global/src/redirects.mjs)
  and run `npm run redirects -w @fira/site-global`; commit the regenerated
  `vercel.json`.

### Language

- Interface text lives in [`packages/site-core/src/i18n.ts`](packages/site-core/src/i18n.ts),
  never inline in a page. Add the key to the `UIStrings` type, then to the
  `en` table **and** the `fa` table. If you cannot write Persian, add the
  English text to `fa` too and say so in the pull request — a native speaker
  on the Iran committee will translate it. (A missing key falls back to
  English, so nothing breaks.)
- Dates go through `formatDate` / `formatDateRange`, so the Iran site shows
  the Solar Hijri calendar from the same Markdown date.

### Code

- **Comments say why, not what.** The codebase explains its decisions — why a
  league falls back to its category's rules, why flags render nothing for an
  unknown country. Keep that up: if you made a non-obvious choice, the next
  contributor needs to know the reason before they "simplify" it away.
- Astro components with scoped `<style>`; TypeScript in `.ts` files. No CSS
  framework, no client-side JavaScript unless an interaction truly needs it.
- Keep dependencies few. Every package added is one more thing a volunteer has
  to keep updated. If you need one, say why in the pull request.
- Shared queries go in `packages/site-core/src/content.ts`, and filter drafts
  there, so no page can leak an unpublished entry.

### Pull request checklist

- [ ] `npm test` and both site builds pass locally
- [ ] Checked at 360px wide (and 1280px) — no sideways scroll, nothing cut off
- [ ] Checked in dark mode, if you changed anything visual
- [ ] Checked the Iran site (right-to-left), if you changed a shared package
- [ ] New interface text is in `i18n.ts` (`en` and `fa`)
- [ ] Schema changes are mirrored in every affected `admin/config.yml`
- [ ] Renamed or removed URLs have redirects

## 5. Starting a site for your national committee

A new country or event site is a config file, a front page and its content —
not a fork. Copy `sites/iran`, follow [`sites/_template/README.md`](sites/_template/README.md),
and open a pull request. If your language is not English or Persian, add a
table to `i18n.ts`; the rest (direction, webfont, calendar) follows from the
`locale` setting.

## 6. Getting help

- **Questions and ideas**: open an issue with the *Question or idea* template.
- **Something broken on the live site**: open an issue with the *Bug report*
  template, and include the page address and your device.
- **Content that needs changing but you have no editor access**: use the
  *Content change* template, or ask your category admin or FIRA HQ.

Security problems should **not** go in a public issue — email FIRA HQ (see the
contact page on the site) instead.

By contributing you agree that your contribution is licensed under the
[MIT licence](LICENSE), like the rest of the repository.
