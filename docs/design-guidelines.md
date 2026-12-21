# Design guidelines

How the FIRA sites look, and why — for anyone changing a component or page.
The tokens themselves are in [`packages/theme/tokens.css`](../packages/theme/tokens.css);
this page is about how to use them.

## The idea: a sports federation, not a conference

FIRA is a sports federation, and the reference point is the way the
**Olympic Games** present sport: big, condensed headlines; one
clear colour per discipline; photography and event artwork treated as the
hero rather than decoration; and information — dates, venues, rules, results —
laid out so it can be found in seconds on a phone in a stadium.

In practice that means:

| Principle | How it shows up |
|---|---|
| **Disciplines have colours** | Each category owns a hue (`--category-challenge`, `-air`, `-sports`, `-youth`), the way each Olympic sport has its pictogram and colour. A league inherits its category's hue as `--hue`: badges, eyebrows, buttons, rule cards, the committee card's top border. |
| **Display type for names, body type for reading** | Barlow Condensed for event and league names (`h1`, hero titles, section heads), in sentence case. Barlow for anything read at length. No all-caps: no `text-transform: uppercase`, and no capitals typed for emphasis; acronyms like FIRA stay as they are. |
| **Pictograms** | Each league has a line pictogram (`Pictogram.astro`) in a disc of its hue. |
| **Artwork is shown whole** | An event poster is a designed object. It is never cropped — see [images and posters](#images-and-posters). |
| **Facts first** | Dates in large display type on event cards; rules as the first section of a league page; status words (*Upcoming*, *Live now*, *Concluded*) with an icon, not colour alone. |
| **Quiet surfaces** | White and a navy-tinted grey (`--surface`, `--surface-sunken`); the brand navy is reserved for the header band, footer and hero. |

What we do **not** do: the Olympic rings, or any Olympic marks, names or
artwork. The inspiration is the presentation, not the brand.

## Tokens

Use a token for every colour, size, space, radius and duration — never a raw
value in a component. This is what lets a national committee reskin from its
`theme.config.json`, and what makes dark mode a token swap rather than per-
component code.

| Need | Token |
|---|---|
| Text | `--ink`, `--ink-muted`, `--ink-faint` |
| Backgrounds | `--ground` (page), `--surface` (cards), `--surface-sunken` (grey cards, panels) |
| Lines | `--line`, `--line-strong` |
| Brand | `--brand-surface` (areas that carry white text), `--brand-accent` (links, buttons) |
| Category | `--category-*`, or `--hue` inside a league or category page |
| Type sizes | `--step--1` … `--step-5` (fluid: they scale with the screen) |
| Space | `--space-3xs` … `--space-2xl` |
| Shape | `--radius-sm`, `--radius`, `--radius-lg`, `--radius-pill` |
| Motion | `--ease` with `--duration-feedback` (hover) or `--duration-enter` (panels) |

Hard-coded exceptions exist only where a colour must hold whatever the theme —
white text over a photograph in the hero, the red of a PDF icon.

## Layout

- **Phone first.** Write the single-column layout as the default and add
  columns in a `min-width` media query. The breakpoints in use are `40rem`
  (large phone), `48rem` / `52rem` (tablet) and `60rem` (desktop).
- **Content width** is `--content-width` (74rem) through the `.wrap` class;
  running text is capped at `--prose-width` (44rem).
- **Order for the phone, then place for the desktop.** On a league page the
  source order is rules → committee → about → editions, which is the right
  reading order on a phone; on a desktop CSS grid areas move the committee into
  a sticky side column. Do the same rather than duplicating markup for two
  screen sizes.
- **Long pages get jump links.** A horizontally scrolling row of pills under
  the header (see the league page) lets a phone reader skip to a section.
- **Sticky things clear the sticky header**: it is 65px tall on a phone and
  73px on a desktop. Set `top` and `scroll-margin-top` accordingly.

### No sideways scrolling, ever

Test at **320, 360 and 390px**. `body` has `overflow-x: hidden`, which hides
overflow but does not fix it — clipped text is still clipped. The recurring
causes:

- grid columns with a fixed minimum (`minmax(14rem, 1fr)`): use
  `minmax(min(14rem, 100%), 1fr)` or a phone-first single column;
- flex and grid children with long content: give them `min-width: 0`;
- long URLs and words: `overflow-wrap: anywhere` (Prose and headings have it);
- wide tables and chip rows: give them their own `overflow-x: auto` container.

## Images and posters

Use **`MediaFrame`** (`@fira/ui/MediaFrame.astro`) for any image that could be
an event poster — news covers, event posters, page covers. Plain `<img>` is
fine for photos you control, like portraits.

MediaFrame reads the image's real width and height from the file at build time
(`@fira/ui/image-size`), so the layout is right on first paint, and then:

- **With a `ratio`** (cards in a grid, which must line up): if the image is
  close to the frame's shape it fills it; if not — a portrait poster in a 4:3
  news card — the whole poster is shown over a blurred, enlarged copy of
  itself, the way broadcast graphics frame a vertical image. Photos fill more
  readily than posters, because trimming a photo's edges loses no words.
- **Without a `ratio`** (articles, heroes): the frame takes the image's own
  proportions. `maxHeight` stops a tall poster running off a phone screen.
- **`zoomable`** wraps it in a link to the full-size file, for posters worth
  reading.

Pages can also branch on shape with `shapeOf(imageSize(src))` — `portrait`,
`square` or `landscape`. The news article does: a portrait or square cover
sits **beside** the headline on a desktop and runs edge to edge under it on a
phone; a landscape photo runs full width. The event hero does too: a portrait
poster stands narrow beside the title, a landscape one gets more width, and on
a phone the poster leads the hero instead of being hidden.

When the shape cannot be read (a remote URL, the visual editor's live
preview), everything falls back to showing the image whole — never a crop.

## Components

| Component | Use |
|---|---|
| `Header`, `Footer` | Site chrome. Menu and footer links are content, edited in the CMS. |
| `EventHero` | The featured event: city photo behind, title, dates, poster |
| `EventCard` / `EventTile` | Events in lists and grids |
| `NewsCard` | News in lists and grids; `lead` for the top story |
| `MediaFrame` | Any poster or cover — see above |
| `Prose` | Rendered Markdown: measure, headings, scrollable tables, long-URL wrapping |
| `SectionHead` | Eyebrow + title + "view all" link above a section |
| `CategoryChip` | A category's name in its hue |
| `Pictogram` | A league's pictogram |
| `Flag` | A country's flag; renders nothing for an unknown country |
| `ThemeToggle` | Light / dark |

## Right-to-left

The Iran site is Persian and right-to-left. Use logical properties
(`margin-inline-start`, `inset-inline-end`, `padding-block`, `text-align:
start`) and the layout mirrors itself. Arrows that point "forward" need
flipping: `:global([dir="rtl"]) .arrow { scale: -1 1; }`.

## Accessibility

- Text and controls meet WCAG AA contrast in both themes — check dark mode.
- Status is never colour alone: a word, plus an icon or dot.
- Every image has an `alt`; decorative ones `alt=""`. MediaFrame's blurred
  backdrop is `aria-hidden`.
- Cards are clickable through one stretched link (the title), not a link
  wrapping the whole card, so screen readers hear each destination once.
- Touch targets are at least ~44px tall on phones.
- Motion respects `prefers-reduced-motion` (handled globally in the tokens).
