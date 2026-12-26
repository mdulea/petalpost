## Invariants

- always: fonts + code self-hosted; pages load nothing external except Vercel's `/_vercel/insights/script.js`
- forbidden: edit `public/vendor/` (byte-for-byte as published); commit `.env.local` or other `.env.*`
- ask first: changing production domain `https://www.petalpost.ro`
- NEVER skip/disable/delete failing checks to pass

## Docs

README.md sections, by need:

- project, setup, commands, layout, generated pages -> Overview, Installation, Run, Development, Project structure
- claims in site copy: free, no account, no watermark, host + guest abilities -> Product facts
- page language pairs, hreflang alternate links -> Page languages
- UI string groups in `public/js/i18n.js`, new feature strings -> UI strings
- new occasion -> Add an occasion; new template -> Add a template; new API route -> Add an API route
- worktrees, branches, checks, pull requests, merges, commit + pull request messages -> README Workflow
- reviewer coverage and authorization checks -> README Review
- env vars `DATABASE_URL`, `DATABASE_URL_UNPOOLED`; database, migrations -> Deployment, Database
- line endings, dependency upgrades, install errors -> Tooling notes
- deployment, Vercel CLI, `.vercelignore`, security headers, contact address, production-origin changes -> Deployment

## Code

- commands via `pnpm` only; tools via `pnpm exec <tool>`, e.g. `pnpm exec node tests/check-site.js`; global Node.js install forbidden
- site copy == pages, `scripts/occasions*.js`, template text, UI strings in `public/js/i18n.js`: claims only from README Product facts
- plain JavaScript; JSDoc types only where inference fails, e.g. DOM lookup element types; TypeScript strict off
- module/function comments state contract; follow existing pattern
- DOM-free logic -> a module in `DOM_FREE` of `tests/check-dom-free.js`, so `tests/` checks run in Node
- new dependency -> justify

## Testing

- behavior change -> add/update `node:test` checks in `tests/`; test headers state coverage briefly

- new or edited browser test -> run it alone first, `pnpm test:browser <spec> -g "<name>"`; then full `pnpm check`
- local browser tests run Chromium only; WebKit runs in CI, or locally with `BROWSER_CHECK_WEBKIT=1` on a host that can start it
- before finishing: `pnpm fix`, then `pnpm check` passes

## Gotchas

- `scripts/server.js` matches Vercel: `vercel.json` headers; clean URLs off so `/editor.html` loads without redirect; serves `public/`; `/` -> `public/index.html`, `/ro/` -> `public/ro/index.html`; dir listings off; `/api/*`, `/e/{id}`, `/ro/e/{id}` -> PGlite, never Neon; `check-site.js` checks it
- inline scripts blocked by CSP -> page scripts in files; inline `style` attributes allowed for the envelope colors of `renderEnvelope`
- package store: `.pnpm-store/` inside repo
- `public/js/analytics.js` == classic script; ESLint `sourceType: 'script'`
- new page-level global from classic script -> declare in `types/globals.d.ts` + ESLint globals

## Workflow

README Workflow == procedure; agent limits:

- work + commit only in own worktree; main checkout + other agents' worktrees forbidden, except post-merge cleanup
- push + open pull request only when user says branch ready
- merge -> only on request
- after own pull request merges -> follow README Workflow cleanup; unasked
- apply a Neon migration only with explicit authorization for the verified target and pending files
- migration keeps deployed code working; production runs previous code until merge deploys; failure example: renaming a column the deployed code reads
- output: changes, reasons, tests
