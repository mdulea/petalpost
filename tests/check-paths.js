import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = fileURLToPath(new URL('..', import.meta.url));
const PATH = /(?<![\w./@:*{-])(?:\.{1,2}\/)?[\w.-]+(?:\/[\w.-]+)+\.(?:js|css|html|sql|json|md|ts)\b(?![*{])/g;
const files = execFileSync('git', ['ls-files', '*.md'], {
  cwd: root,
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => file && !file.startsWith('public/vendor/'));

test('every file path named in Markdown exists', () => {
  const missing = [];
  for (const file of files) {
    const prose = readFileSync(join(root, file), 'utf8');
    for (const [path] of prose.matchAll(PATH)) {
      const found = [root, join(root, 'public'), join(root, dirname(file))].some((base) =>
        existsSync(join(base, path)),
      );
      if (!found) missing.push(`${file}: ${path}`);
    }
  }
  assert.deepEqual(missing, []);
});
