# @fira/site-core

The pages, layout and content queries every FIRA site shares.

A site registers the integration and gets the whole site back:

```js
import siteCore from "@fira/site-core";
import site from "./theme.config.json" with { type: "json" };

export default defineConfig({
  integrations: [siteCore({ locale: site.locale })],
});
```

## What it injects

| Route | |
|---|---|
| `/news`, `/news/[...slug]` | The news archive and each entry |
| `/events` | Upcoming, regional and past, grouped |
| `/categories`, `/categories/[category]`, `/categories/[category]/[league]` | The competition hierarchy |
| `/rss.xml` | The news feed |
| `/404` | |
| `/[...slug]` | Standalone pages — About, contact, committee |

**Not** the front page. It is the one route that genuinely differs per site —
the federation opens with its categories, a national committee with its own
competition — so each site writes its own rather than having a shared one bent
out of shape by configuration.

### Overriding a route

Create the file at the same path in your own `src/pages/`. The integration
checks for it and skips its own injection, logging which routes a site has
taken over. That is a deliberate check rather than letting both routes exist,
so the winner is not left to Astro's internal ordering.

## Configuration

The layout reads the site's `theme.config.json` through the alias
`virtual:fira/site`, which the integration points at each site's own file.
Anything the layout reads — `nav`, `contact`, `footerGroups`, `copyright` —
must also be declared in that site's CMS config, or an editor's first save
will drop it.

## Language

`locale` is the only switch:

- `dir="rtl"` for right-to-left scripts, from the list in `i18n.ts`
- the webfont for that script, and no other — an English site ships no Persian
  glyphs and vice versa
- interface strings from the matching table, falling back to English key by key
- the locale's calendar, so the same Markdown date renders as `17 July 2026` or
  `۲۶ تیر ۱۴۰۵`

Stylesheet order matters and is owned here rather than by the layout: tokens
first, then the font file that overrides them. Reversed, every Persian
override — family, leading, letter-spacing — silently loses to the defaults.

Add a language by adding a table to `src/i18n.ts`.

## Schemas

`@fira/site-core/schemas` exports the field groups rather than finished
collections, so a site composes what it needs:

```ts
const news = defineCollection({
  loader: markdown("news"),
  schema: z.object({ ...newsBase, leagues: z.array(reference("leagues")) }),
});
```

The four categories are fixed federation-wide. Leagues are not: Iran runs a
smart-home simulation and a warehouse league the global site does not, and
skips AndroSot. That is why leagues are a content collection each site fills
in rather than a list in code.
