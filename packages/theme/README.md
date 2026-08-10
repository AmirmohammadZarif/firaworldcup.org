# @fira/theme

Design tokens shared by every FIRA site: colour, typography, spacing and
radii, exposed as CSS custom properties.

Each site sets its own brand values in `sites/<site>/theme.config.json`; this
package turns them into the variables the components consume, so a country
site gets its own colours without forking any component code.

Added in Phase 2.
