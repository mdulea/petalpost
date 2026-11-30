// Fails when .agents/skills is missing, is not a symbolic link, or does not resolve to .claude/skills, and when
// .vercelignore, .prettierignore or the ESLint ignores leave .agents/ out. Codex and Antigravity both read
// .agents/skills; .claude/skills is the one copy of every skill.
// Run: pnpm exec node tests/check-skill-links.js
import assert from 'node:assert/strict';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import eslintConfig from '../eslint.config.js';

const LINK = '.agents/skills';

const path = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));

// Without core.symlinks, or on Windows without Developer Mode, Git checks the link out as a plain file.
const FIX =
  `${LINK} must be a symbolic link to ../.claude/skills. On Windows, turn on Developer Mode, run ` +
  `git config core.symlinks true, then run git checkout -- ${LINK}.`;

test(`${LINK} is a symbolic link to .claude/skills`, () => {
  const stats = lstatSync(path(LINK), { throwIfNoEntry: false });
  assert.ok(stats?.isSymbolicLink(), FIX);
  assert.ok(existsSync(path(LINK)), FIX);
  assert.equal(realpathSync(path(LINK)), realpathSync(path('.claude/skills')), FIX);
});

test('.vercelignore, .prettierignore and ESLint skip .agents/', () => {
  for (const file of ['.vercelignore', '.prettierignore']) {
    assert.ok(readFileSync(path(file), 'utf8').split('\n').includes('.agents/'), `${file} lacks .agents/`);
  }
  const { ignores } = /** @type {{ ignores: string[] }} */ (eslintConfig[0]);
  assert.ok(ignores.includes('.agents/'), 'eslint.config.js ignores lack .agents/');
});
