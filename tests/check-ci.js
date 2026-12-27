import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { projectsFor, WEBKIT_ENV } from '../playwright.config.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const { scripts } = JSON.parse(read('package.json'));
const WORKFLOW = read('.github/workflows/checks.yml');

test('local unit tests also run in CI alongside the full suite', () => {
  assert.equal(scripts.check, 'pnpm test');
  assert.match(scripts.test, /^node --test --test-isolation=none (tests\/check-[a-z-]+\.js ?)+$/);
  assert.equal(scripts['test:node'], 'node --test tests/check-*.js');
  for (const name of ['format:check', 'lint', 'typecheck', 'test:node', 'test:browser']) {
    assert.ok(
      WORKFLOW.split('\n').some(
        (line) => line.trim() === '- run: pnpm ' + name || line.trim().startsWith('- run: pnpm ' + name + ' '),
      ),
      name,
    );
  }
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
