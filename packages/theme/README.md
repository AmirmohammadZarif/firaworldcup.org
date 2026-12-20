# @fira/theme

Design tokens shared by every FIRA site: colour, typography, spacing, radii and
motion, exposed as CSS custom properties in [`tokens.css`](tokens.css), plus the
webfonts per script (`fonts-latin.css`, `fonts-fa.css`).

Each site sets its own brand values in `sites/<site>/theme.config.json`;
[`brand.mjs`](brand.mjs) turns them into the `--site-*` variables the tokens
fall back from, so a country site gets its own colours without forking any
component code. Dark mode is a second set of token values, applied from the
OS preference or the theme toggle — no component styles itself per theme.

How to use the tokens — and the design language behind them — is in
[docs/design-guidelines.md](../../docs/design-guidelines.md).
