import assert from 'node:assert/strict';
import { test } from 'node:test';

test('the deadline and deletion moments do not depend on the runtime time zone', async () => {
  const { execFileSync } = await import('node:child_process');
  const script = `const c = await import(${JSON.stringify(new URL('../public/js/countdown.js', import.meta.url).href)});
    console.log(c.deadlineEnd('2026-06-15').toISOString(), c.deletionStart('2026-01-15').toISOString());`;
  for (const TZ of ['America/Los_Angeles', 'Asia/Tokyo', 'UTC']) {
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      env: { ...process.env, TZ },
      encoding: 'utf8',
    });
    assert.equal(output.trim(), '2026-06-15T21:00:00.000Z 2026-01-16T21:59:00.000Z', TZ);
  }
});
