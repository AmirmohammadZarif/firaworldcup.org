# @fira/ui

Astro components shared by every FIRA site — header and footer, event hero and
cards, news cards, the poster frame, prose, flags and pictograms.

Components read their colours and type from the CSS variables that
[`@fira/theme`](../theme) emits, never from hard-coded values, which is what
lets one component set serve the global site and every national federation.
Every component works right-to-left: they use logical CSS properties.

Import by path:

```astro
---
import NewsCard from "@fira/ui/NewsCard.astro";
import MediaFrame from "@fira/ui/MediaFrame.astro";
import { imageSize, shapeOf } from "@fira/ui/image-size";
---
```

| Component | |
|---|---|
| `Header`, `Footer`, `ThemeToggle` | Site chrome; menu and links come from the site config |
| `EventHero` | The featured event, full-bleed; the poster column adapts to the poster's shape |
| `EventCard`, `EventTile` | Events in lists; poster cards go horizontal on phones |
| `NewsCard` | News in lists; `lead` for the top story |
| `MediaFrame` | Shows posters whole and photos filled — see below |
| `Prose` | Rendered Markdown |
| `SectionHead`, `CategoryChip`, `Pictogram`, `Flag` | Small pieces |

## MediaFrame and image-size

Event posters arrive in every shape, and a fixed `object-fit: cover` frame cut
their dates off. `image-size.ts` reads an image's width and height from its
file header under the site's `public/` at build time (PNG, JPEG with EXIF
rotation, GIF, WebP — no dependencies), and `MediaFrame` uses it:

- `ratio="4 / 3"`: a fixed frame for grids. Fills when the image is close to
  that shape; otherwise shows it whole over a blurred copy of itself.
- no `ratio`: the frame takes the image's own proportions; `maxHeight` caps it.
- `zoomable`: links to the full-size file.

If the size cannot be read (remote URL, live preview), it shows the image
whole. See [the design guidelines](../../docs/design-guidelines.md#images-and-posters).
