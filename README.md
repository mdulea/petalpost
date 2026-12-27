# Petalpost

## Fresh clone

### Prerequisites

- pnpm 12.18.0 on your PATH, installed standalone or through `corepack enable pnpm`.

`package.json` pins pnpm 12.18.0 in `packageManager`.
`devEngines.runtime` pins Node.js 26.13.1, and pnpm installs it into `node_modules/.bin`.
Every `pnpm` script runs on the pinned Node.js, whatever version is installed globally.

### Installation

```bash
git clone https://github.com/mdulea/petalpost.git
cd petalpost
pnpm install
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

The last command makes `git blame` skip the commit that first formatted the project with Prettier.

### Run

```bash
pnpm dev
```

The site is served at `http://localhost:3000`.
`scripts/server.js` serves the files and answers the `/api/` paths from a PGlite database in `.pglite/`, so local replies never reach Neon.
Delete `.pglite/` to start with no invitations or accounts.
The local server records account emails in a capture outbox instead of sending them. Open `http://localhost:3000/api/outbox` to read every email since the server started, with its link.
The browser reuses fonts, artwork and link preview images for 7 days, as in production. After you edit one, reload with the browser cache disabled.
Opening the HTML files directly does not work, because browsers refuse ES modules loaded from the file system.

## Contributing

### Workflow

Every change reaches `main` through a pull request.
Branch protection on `main` requires a pull request and a passing `checks` job, blocks force pushes and deletion, and applies to administrators too.
The `checks` workflow runs on each pull request event, such as opening the pull request or pushing to its branch, and on each push to `main`.
A push to a branch without a pull request runs no checks.
The main checkout stays on `main` and changes only through `git pull --ff-only`.

1. In the main checkout, with no uncommitted changes, run `pnpm worktree add <type> <task>`.
   The type is one of `feat`, `fix`, `docs`, `refactor`, `test` and `chore`.
   The task is lowercase words joined by hyphens, such as `setup-guide`.
   The command fetches `origin`, creates the branch from `origin/main` and installs dependencies from the main checkout's `.pnpm-store/`.
   Pass `--base <branch>` to start at a different branch on `origin`.
   Run `pnpm worktree list` to see registered worktrees, local changes and unregistered folders.
2. Work only in that worktree. Each behavior change adds or updates a check in `tests/`.
3. Run `pnpm fix` to format and regenerate the site, then `pnpm check` for the fast unit suite. Commit in the worktree. `pnpm test` runs the same suite. Leave lint, formatting verification, type checking, the full Node suite, database checks, screenshots and Chromium and WebKit tests to CI.
4. Push with `git push -u origin HEAD` and open a pull request with `gh pr create`.
   Set the pull request base to the branch used for the worktree. If the change adds a migration, keep the schema compatible with the deployed code and name the pending files in the pull request.
5. Squash-merge the pull request after the `checks` job passes.
   The repository allows only squash merges, builds the commit message from the pull request title and body, and deletes the remote branch.
6. If the pull request merged into `main`, update the main checkout with `git pull --ff-only`. Run `pnpm worktree remove <type>-<task>` from the main checkout.
   The command removes the worktree, and `.worktrees/` once it is empty.
   It force-deletes the local branch, because a squash merge leaves that branch unmerged.
   It prunes the remote-tracking branches whose remote branch GitHub deleted, and deletes the remote branch when it still exists.
   When Windows refuses to delete the worktree folder, because a shell or another program still uses it, the command retries the deletion for about 2 seconds and still deletes the branches.
   A folder that stays behind is named in the output, and the command exits with status 1.

When a rebase or merge conflicts in `scripts/lastmod.json`, `sitemap.xml` or a generated region of a page, take either side and run `pnpm fix`, which writes them again.

### Changes

- Write plain JavaScript. Keep code, configuration and Markdown free of comments. Put durable design rationale in [decisions](docs/decisions/). Keep published files in `public/vendor/` byte-for-byte intact.
- Use [Product facts](PRODUCT.md#product-facts) for claims and the [glossary](GLOSSARY.md) for terms. Update both languages together. Edit generated content at its source and include the regenerated output.
- Keep fonts and code self-hosted. The only external script is `/_vercel/insights/script.js`. Justify new dependencies.
- Publish an urgent artwork correction under a new file name, as [font and artwork caching](docs/decisions/0009-reuse-fonts-and-artwork.md) explains.
- Keep credentials and environment files out of Git. Apply a Neon migration only with explicit authorization for the verified target and pending files. Use the direct connection for `pnpm migrate --plan`. Review the target and ordered filenames before `pnpm migrate --apply <target> <filename> ...`.

### Review

Compare the committed diff with the worktree's starting commit. Review project standards and the requested behavior in separate passes.
Give both passes the changed filenames. Split a diff that exceeds the reviewer's context into file groups within each pass, and include related caller and test changes with each group.
Each report lists the file groups it read and any that remain unread. Review the unread groups before marking the diff reviewed.
For authorization changes, the behavior review checks the exact outcome for each affected role and route, including the successful operation and the expected refusal.

### Commits and pull requests

- A commit subject and a pull request title state the reason for the change in the imperative and in sentence case, with no type prefix, such as `Keep local checks fast`.
- A commit body and a pull request body explain the approach and the context, constraints and tradeoffs that the diff does not show. Leave implementation details to the diff.
- When a formatting-only commit lands on `main`, add its hash to `.git-blame-ignore-revs`.

Agents: [AGENTS.md](AGENTS.md).
