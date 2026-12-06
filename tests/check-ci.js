// Fails when .github/workflows/checks.yml leaves out a script that pnpm check runs, when the required checks job does
// not need every other job, or when the browser jobs leave out a Playwright project or one of its shards, and when a
// local browser run includes WebKit without CI or BROWSER_CHECK_WEBKIT.
// Run: pnpm exec node tests/check-ci.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { projectsFor, WEBKIT_ENV } from '../playwright.config.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const { scripts } = JSON.parse(read('package.json'));
const WORKFLOW = read('.github/workflows/checks.yml');

// The scripts that run a command themselves, reached from name through each `pnpm <script>` part of its command.
function leaves(name) {
  return scripts[name].split('&&').flatMap((part) => {
    const script = part.trim().match(/^pnpm (\S+)$/)?.[1];
    return script in scripts ? leaves(script) : [name];
  });
}

test('CI runs each script that pnpm check runs, as a step of its own', () => {
  // Script names hold only letters and colons, so each reads literally in the pattern.
  const runs = (name) => new RegExp(`run: pnpm ${name}( |$)`, 'm').test(WORKFLOW);
  const missing = [...new Set(leaves('check'))].filter((name) => !runs(name));
  assert.deepEqual(missing, []);
});

test('the required checks job needs every other job', () => {
  const jobs = [...WORKFLOW.split('\njobs:\n')[1].matchAll(/^ {2}([\w-]+):$/gm)].map(([, id]) => id);
  const needs = WORKFLOW.match(/^ {4}needs: \[(.*)\]$/m)?.[1].split(', ') ?? [];
  assert.deepEqual(needs.toSorted(), jobs.filter((id) => id !== 'checks').toSorted());
});

test('CI runs every shard of every Playwright project', () => {
  const entries = [...WORKFLOW.matchAll(/- \{ project: (\w+), shard: (\d+), shards: (\d+) \}/g)];
  for (const { name } of projectsFor({ CI: 'true' })) {
    const own = entries.filter(([, project]) => project === name);
    const shards = Number(own[0]?.[3]);
    const expected = Array.from({ length: shards }, (_, i) => `${i + 1}/${shards}`);
    assert.deepEqual(
      own.map(([, , shard, total]) => `${shard}/${total}`),
      expected.length ? expected : ['at least one shard'],
      `${name} shards`,
    );
  }
});

test('a local browser run includes WebKit only when CI or BROWSER_CHECK_WEBKIT is set', () => {
  const names = (env) => projectsFor(env).map(({ name }) => name);
  assert.deepEqual(names({}), ['chromium']);
  assert.deepEqual(names({ CI: 'true' }), ['chromium', 'webkit']);
  assert.deepEqual(names({ [WEBKIT_ENV]: '1' }), ['chromium', 'webkit']);
});
