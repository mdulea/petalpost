## Invariants

- Self-host all fonts and code. Pages may load only `/_vercel/insights/script.js` externally.
- Keep `public/vendor/` byte-for-byte as published. Never commit `.env` or `.env.*` files.
- Ask before changing the production domain `https://www.petalpost.ro`.
- Never skip, disable or delete a failing check to pass.

## Development

Follow [fresh clone setup](README.md#fresh-clone) and [contributing guidelines](README.md#contributing), including workflow, review, commits and cleanup. Use [Product facts](PRODUCT.md#product-facts) for site claims and [GLOSSARY.md](GLOSSARY.md) for terminology.

## Project structure

- `public/` maps to site URLs. English pages live at the root and Romanian pages in `public/ro/`. The editor and guest view share `editor.html`. Hosts use `my-invitations.html` and `manage.html`.
- `public/js/` contains the browser modules. See `i18n.js` for routes and UI strings, `templates.js` and `templates-ro.js` for the catalog, `invite.js` and `rsvp.js` for shared rules, `personal/` for personal links and `tracker/` for host tools.
- `public/css/` contains the shell, studio, stationery, application and font styles. `public/fonts/`, `public/art/` and `public/previews/` hold local assets.
- `scripts/pages.js` builds occasion pages, shared regions between paired template elements, alternate links, metadata and the sitemap. Edit `scripts/occasions.js`, `scripts/occasions-ro.js` and `scripts/occasion-directory.js` for occasion content. Run `pnpm pages` to regenerate pages and `scripts/lastmod.json`. `scripts/previews.js` renders preview images. `scripts/build.js` copies the site to `dist/`.
- `api/index.js` routes Vercel requests to `server/api.js` and `server/event-page.js`. Register handlers in `server/routes/index.js`. Invitation authorization lives in `server/invitations.js`, party credentials in `server/parties.js`, sessions in `server/accounts.js` and email in `server/mail.js`.
- `server/postgres.js` uses pooled `DATABASE_URL`. `server/migrate.js` applies `server/migrations/` over direct `DATABASE_URL_UNPOOLED`. Local development uses `scripts/server.js` and PGlite.
- `types/` holds declarations. `tests/` contains Node checks, Playwright specs and their setup modules. `.github/workflows/checks.yml` runs the full suite.
- `docs/decisions/` records architecture and product decisions. `docs/petalpost-flow.html` diagrams the site.

## Code

- Use pnpm for project commands and `pnpm exec <tool>` for tools. Use the pinned Node.js runtime. Never install Node.js globally.
- Limit claims on pages, in occasion copy, templates and UI strings to the product facts.
- Write plain JavaScript. Keep code, configuration and Markdown free of comments. Put declarations in `types/` where inference needs help.
- Put DOM-free logic in modules listed in `DOM_FREE` in `tests/check-dom-free.js` so Node can import them.
- Justify new dependencies.

## Testing

- Add or update `node:test` checks for behavior changes. Name tests for the behavior they cover.
- Run `pnpm fix`, then `pnpm check`. Only fast unit tests run locally. Leave all other checks to CI, including browser tests.

## Runtime

- The local server mirrors `vercel.json` headers and serves explicit HTML URLs without redirects. Directory listings are off. Both language roots serve their index pages. API calls and published invitation paths use local PGlite and never reach Neon.
- CSP blocks inline scripts. Put page scripts in files. Inline style attributes are allowed for envelope colors in `renderEnvelope`.
- Keep the package store in `.pnpm-store/` inside the repository.
- `public/js/analytics.js` is a classic script. Declare new classic script globals in `types/globals.d.ts` and ESLint.

## Workflow

Follow the [README workflow](README.md#workflow) with these agent limits.

- Work and commit only in your own worktree. Leave the main checkout and other worktrees alone except for authorized setup and post-merge cleanup.
- Push and open a pull request only when the user says the branch is ready. Merge only on request.
- After your pull request merges, follow the README cleanup procedure without waiting for a request.
- Apply Neon migrations only with explicit authorization for the verified target and pending files. Keep the deployed version working until the merge deploys.
- Report changes, reasons and tests.
