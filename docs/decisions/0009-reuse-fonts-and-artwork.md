# Reuse fonts and artwork between visits

Fonts, artwork and link preview images rarely change, but browsers checked each one with the server before reusing it. Files in `/fonts/`, `/art/` and `/previews/` now have a lifetime of 7 days, during which browsers reuse them without a check. For the next 30 days they show the stored copy and revalidate it in the background. Pages, styles and scripts are still checked on every load, so a release never mixes old and new code. API responses and published invitation pages are never stored.

The tradeoff is that a returning visitor can see replaced artwork for 7 days, and once more on the first visit within the following 30 days. Replace a file in place when that delay is acceptable. Publish an urgent correction under a new file name and update every reference to it. Template artwork and link preview paths are built from the template ID, which published invitations store. Renaming one of these files needs a code change that maps the ID to the new name. Never change the ID. Shared artwork, such as `table.webp`, has fixed names in the pages, styles and scripts that use it.

The files are not marked immutable, because their names do not change with their content. Content-hashed names would allow longer lifetimes, but they need a build step that rewrites script imports.

`vercel.json` defines the lifetimes and the local server mirrors them. Vercel removes `stale-while-revalidate` from `Cache-Control` when that is the only cache header, so the rule also sets `Vercel-CDN-Cache-Control`. Vercel uses that header for its own cache and does not send it to browsers. Its value is 1 hour because Vercel reports how long it has held a file in the `Age` header, and browsers subtract that from the 7 days.
