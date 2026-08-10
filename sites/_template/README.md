# Site template

Starting point for a new country or event site.

To add one: copy this directory to `sites/<country>`, fill in
`theme.config.json` with the brand's name, domain, logo and colours, then
create a Cloudflare Pages project pointing at it.

No component code needs to be written — the shared design system in
[`packages/ui`](../../packages/ui) reads the config and renders accordingly.

Added in Phase 6.
