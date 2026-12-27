# Generate shared page content before deployment

Visitors and search crawlers need the same page titles, links, navigation and template cards before any browser script runs. Petalpost commits complete HTML in both languages. The development server serves that tree directly and the deployment build copies it to `dist/`.

The page generator writes occasion pages in full. On hand-written pages, paired empty `template` elements with matching `data-start` and `data-end` values delimit the sections it owns. The elements are inert and work in both the head and the body. They are still DOM children, so selectors that depend on sibling positions need care.

For hand-written pages, the sitemap fingerprint omits the contents of generated sections and normalizes whitespace. For an occasion page, the generator fingerprints the occasion content. A shared footer edit therefore leaves unrelated sitemap dates alone. The tradeoff is that contributors must regenerate and commit the output. CI compares the committed pages with a fresh generation.

Published invitation URLs need a per-invitation link preview. The same-origin event handler uses the editor page as a shell, removes its static language alternates and sets the preview metadata for the request. Private guest credentials stay in URL fragments.
