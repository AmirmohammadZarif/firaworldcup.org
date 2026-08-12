# Site template

Starting point for a new country or event site. `sites/iran` is the worked
example — copy it rather than this directory, which holds only these notes.

A site is four things:

```
theme.config.json    Name, domain, colours, language, and the menu
astro.config.mjs     Six lines: register siteCore(), point at the config
src/content.config.ts   Compose the shared schemas, add anything local
src/content/…        The Markdown
```

Everything else — news, events, categories, leagues, standalone pages, the
feed, the 404 — is injected by
[`@fira/site-core`](../../packages/site-core/README.md). A site writes its own
`src/pages/index.astro`, because the front page is the one route that really
does differ, and may override any injected route by creating a file at the
same path.

## Language

Set `locale` and the rest follows: `dir="rtl"` for right-to-left scripts, the
matching webfont, translated interface strings, and the locale's own calendar.
Persian dates render as ۲۶ تیر ۱۴۰۵ without any per-site work.

Adding a language means adding a table to
[`packages/site-core/src/i18n.ts`](../../packages/site-core/src/i18n.ts).
Missing keys fall back to English rather than rendering blank, so a new locale
is usable from its first line.

## Deploying

Create a Cloudflare Pages project with build command
`npm run build -w @fira/site-<name>` and output directory `sites/<name>/dist`.
