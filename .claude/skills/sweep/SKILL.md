---
name: sweep
description: Work through open petalpost issues in dependency order, one headless session at a time and one pull request per issue, merging up to 15 pull requests. Needs Claude Code, because it starts each session with claude -p.
disable-model-invocation: true
---

# Invariants

- Coordinator = current session, in main checkout; context = plan + pull request numbers + states + session IDs; budget <100k tokens; read only command output named in Workflow; implementer transcripts, diffs, check logs forbidden; code edits forbidden
- Skill invocation == user request to label, comment on, push, open, squash-merge and close planned issues and their pull requests; overrides AGENTS.md Workflow ask-first rules for planned issues only
- Implementer = top-level headless `claude -p` session, one issue, own worktree, so `review` starts subagents; subagent implementers forbidden
- Limits, for usage quota: at most one running `claude -p` session, implementer or fix; per issue: implementer, checks, merge, then next issue; start next `order` item only after previous pull request merged or its issue blocked; stop after `max` merges or per step 12
- Worktree add/remove: coordinator only, serially, from main checkout; worktree dir = branch with `/` -> `-`
- Migrations: production migrations only via coordinator, only per step 8; implementers + fix sessions: `pnpm migrate` against Neon forbidden; migration keeps deployed code working, production runs previous code until merge deploys; failure example: renaming a column the deployed code reads
- Git Bash: prefix every `claude -p` with `MSYS_NO_PATHCONV=1`; else leading `/` of prompt becomes Windows path
- Comments start with `> Written by the sweep coordinator.`

# Workflow

1. Args: `--max <n>` (default 15), issue numbers (optional). `RUN=$(pwd -W)/.sweep/$(date +%Y%m%d-%H%M)`, Windows path for implementers; `mkdir -p "${RUN}"`; `SKILLS=$(cygpath -m ~/.claude/skills)`; `TMP=$(cygpath -m /tmp)`; prompts: `<RUN>`, `<SKILLS>`, `<TMP>` -> these values
2. Labels: `gh label create in-progress --force --color fbca04 --description "A sweep run works on this issue"`; `gh label create blocked --force --color b60205 --description "A sweep run gave up; remove the label to retry"`
3. `pnpm -s sweep-plan <issue numbers> > "${RUN}/plan.json"`; print one line per `order`, `resume`, `parents`, `held` item via `jq`; start without confirmation. Preflight, once, right before the first `claude -p` of step 6 or 9, after its worktree exists: cwd = that worktree, same env as `claude -p`, `MSYS_NO_PATHCONV=1 pnpm --version`; fails -> stop run, start no session, report the error; the command guard blocks every shell command while `pnpm` cannot start
4. Done set = closed issues; parents with empty `subIssues` -> close now per step 10
5. Per `resume` item, one at a time, before step 6: branch `gh pr view <pr> --json headRefName --jq .headRefName`; merge per step 8; fixes per step 9, worktree missing -> block
6. Start next `order` item with every `blockedBy` in done set, ascending plan position, only while no session runs and no pull request awaits merge:

- `gh issue edit <n> --add-label in-progress`
- main checkout: `pnpm worktree add <type> <task>`; type per README Workflow; task = issue title in 2-4 lowercase hyphenated words
- Bash `run_in_background: true`, cwd = worktree:

```sh
MSYS_NO_PATHCONV=1 claude -p "/implement gh issue <n>. Coordinated sweep run: you are in worktree .worktrees/<type>-<task> on branch <type>/<task>; skip pnpm worktree add. Questions you would ask the user -> stop and end with BLOCKED <question>. Branch ready once pnpm fix and pnpm check pass: draft the body per <SKILLS>/pr/SKILL.md, include Closes #<n>, write it to <TMP>/pr-<n>.md, push, open the pull request with gh pr create --body-file <TMP>/pr-<n>.md. Never merge. Then follow <SKILLS>/retrospective/SKILL.md on this session and write its findings, at most 300 words, to <RUN>/<n>.retro.md. Last line: PR <number> or BLOCKED <reason>." --permission-mode auto --output-format json > "<RUN>/<n>.json"
```

7. Implementer exit notification -> `jq -r '.session_id, (.permission_denials | length), (.result | split("\n") | last)' "<output file>"`; record session ID:

- result reports usage limit, e.g. `You've hit your 5-hour limit`, implementer or fix: not a block, not a fix attempt; background `sleep` until reset time it names + 60 seconds; then resume that same session, background, cwd = worktree: `MSYS_NO_PATHCONV=1 claude -p --resume <session id> "Usage limit reset. Continue the task; end with the last line it asks for." --permission-mode auto --output-format json > "<output file without .json>.resume<k>.json"`; its exit notification -> step 7 for implementer, step 9 last line rule for fix
- last line `PR <number>` -> step 8, denials > 0 -> record `jq -r '.permission_denials[] | "\(.tool_name): \(.tool_input.command // .tool_input.file_path // "")"' "<output file>"` per pull request for report
- else block with last line

8. Per pull request: background `gh pr checks <pr> --watch --interval 30 > /dev/null; gh pr view <pr> --json mergeStateStatus --jq .mergeStateStatus` -> notification:

- checks failed: `gh pr checks <pr> --json name,state --jq '.[] | select(.state=="FAILURE") | .name'` -> step 9
- `DIRTY` -> step 9 with conflict
- else `gh pr view <pr> --json files --jq '[.files[].path | select(startswith("server/migrations/"))] | .[]'` non-empty -> cwd = worktree: `pnpm -s exec node --env-file=../../.env.local server/migrate.js > "<RUN>/<n>.migrate.txt" 2>&1; echo $?`; != 0 -> block `migration failed: <first line containing Error in <n>.migrate.txt>`; else record applied files for report
- then `gh pr merge <pr> --squash`; merge refused for conflict -> step 9; merged -> step 10

9. Fix, max 2 attempts per pull request, then block; new session, never `--resume` of implementer; record session ID; usage limit -> per step 7; last line `PUSHED` -> step 8, else block; background, cwd = worktree:

```sh
MSYS_NO_PATHCONV=1 claude -p "Coordinated fix for pull request <pr>, issue #<n>: <failed check names | merge conflict with main>. You are in worktree .worktrees/<dir> on branch <branch>: on conflict git fetch -q origin and git rebase origin/main, then resolve; conflict in scripts/lastmod.json, sitemap.xml or a generated page region -> take either side, pnpm fix regenerates it; fix; pnpm fix; pnpm check; git push --force-with-lease. Then follow <SKILLS>/retrospective/SKILL.md on this fix and add its findings to <RUN>/<n>.retro.md, at most 300 words in total. Never merge. Last line: PUSHED or BLOCKED <reason>." --permission-mode auto --output-format json > "<RUN>/<n>.fix<attempt>.json"
```

10. After merge: main checkout `git pull --ff-only` + `pnpm worktree remove <worktree dir>`; `gh issue edit <n> --remove-label in-progress`; `gh issue view <n> --json state --jq .state` != `CLOSED` -> `gh issue close <n> --comment "<marker> Closed by #<pr>."`; add `<n>` to done set; record report line; per `parents` item in plan order whose `subIssues` all in done set: `gh issue close <p> --comment "<marker> Closed after its sub-issues merged: #<pr>, #<pr>."` + add `<p>` to done set; back to step 6
11. Block `<n>` with reason: `gh issue edit <n> --remove-label in-progress --add-label blocked`; `gh issue comment <n> --body "<marker> <reason>. Worktree kept: .worktrees/<dir>. Remove the blocked label to retry."`; `order` items depending on `<n>`, directly or through other items -> held `blocked by #<n>`
12. Stop: no session running + (`max` merges | every remaining `order` item waits on blocked or held issues); unstarted `order` items -> held `not started, limit reached` | `blocked by #<b>`
13. Retrospectives: run `retrospective` skill on current session; read `${RUN}/*.retro.md`; merge duplicate findings, keep sources as issue numbers; order by severity
14. Write report per Output to `${RUN}/report.md`; print it

# Output

Report template:

```markdown
## Pull requests

- [#<pr>](url) <title>. Closes [#<n>](url), [#<parent>](url). <Applied migration <file>, <file>.>

## Permission denials

- [#<pr>](url) <tool>: <command or path>.

## Held issues

- [#<n>](url) <title>. <blocked: reason | blocked by #<b> | not started, limit reached | plan reason>.

## Findings

1. <finding>. Sources: #<n>, #<n>.

Run files: .sweep/<run>/
```
