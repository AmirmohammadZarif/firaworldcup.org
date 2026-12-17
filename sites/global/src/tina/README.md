# Visual editing with TinaCMS

A trial of on-page editing for **news and pages** on the global site. Open an
article in Tina's editor and the real page sits next to the form: click a
title, summary, cover or the body on the page to jump to that field, and see
the page change as you type.

It runs **beside** Sveltia (`/admin`), not instead of it. Both edit the same
Markdown files in `src/content`, and everything Tina doesn't cover (events,
leagues, people, settings) stays in Sveltia.

## Try it locally

```bash
npm run tina -w @fira/site-global
```

Then open <http://localhost:4321/tina/index.html>. With no TinaCloud keys set
this is **local mode**: no sign-in, and Save writes straight to the files in
your checkout, ready to commit.

## How it fits together

Visual editing is off unless switched on (`npm run tina`, `npm run
build:tina`, or `TINA_EDITING=1`). Off, the build is exactly what it was
before Tina: same static HTML, no Tina code, no server.

On, it adds:

- **Click-to-edit markers**: the shared news and page routes take them from
  site-core's editing hook (`packages/site-core/src/editing/none.ts`
  describes it). `editing.ts` here fills them from Tina's data.
- **Live preview**: while someone types, the editor calls
  `/tina-island/news` or `/tina-island/page` with the unsaved edits.
  `island-route.ts` renders the shared `NewsArticle` or `PageArticle`
  component with them, and the editor swaps the HTML into the page. This is
  the one route that runs on a server, which is why the editing build needs
  an adapter (Node locally, Vercel on Vercel).
- **The editor itself** at `/tina/`, built by `tinacms` from
  `tina/config.ts`. The fields there mirror `src/content.config.ts`, which
  stays the source of truth: the build still validates whatever Tina saves.

`tina/__generated__/` and `public/tina/` are build output and are not
committed.

## What a save does to a file

Tina rewrites the whole file on save, so the **first** save of an entry
migrated from WordPress also tidies its formatting: `*` list markers instead
of `-`, single-quoted strings, the date written in UTC (the same moment), bold
moved outside links. None of it changes how the page renders. Later saves only
show the edit.

## Taking it to production (not done yet)

1. **TinaCloud** (free for 2 editors): create a project for this repository
   at <https://app.tina.io>, and set `PUBLIC_TINA_CLIENT_ID` and `TINA_TOKEN`
   in Vercel. TinaCloud handles sign-in and commits each save to GitHub.
2. **Where the editor runs.** The editing build needs the server route, and
   with an adapter Vercel deploys Astro's own output instead of the plain
   static folder. That could bypass the root `vercel.json` redirects and the
   `/api/cms-auth` function. The simplest safe setup is a **second Vercel
   project** from this repository, used only for editing:
   - Root Directory: `sites/global`
   - Build command: `npm run build:tina`
   - A domain such as `edit.firaworldcup.org`

   The public site keeps building exactly as it does today.
