import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Linter } from 'eslint';

const linter = new Linter();

function hasComment(file, source) {
  if (/\.[cm]?js$/.test(file)) {
    const errors = linter.verify(source, { languageOptions: { ecmaVersion: 'latest' } });
    assert.deepEqual(errors, [], file);
    return linter.getSourceCode().getAllComments().length > 0;
  }
  if (/\.(md|xml|svg|html)$/.test(file) && /<!--/.test(source)) return true;
  if (/\.md$/.test(file)) return /^\s*\[\/\/\]:/m.test(source);
  if (file.endsWith('.html')) {
    for (const [, attributes, body] of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (body.trim() && !attributes.includes('application/ld+json') && hasComment('inline.js', body)) return true;
    }
  }
  if (/\.(html|css)$/.test(file)) return /\/\*/.test(source);
  if (/\.sql$/.test(file)) return /--|\/\*/.test(source.replace(/'(?:''|[^'])*'/g, ''));
  if (/\.(ts|json)$/.test(file)) return /\/\*|\/\//.test(source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, ''));
  if (
    /\.ya?ml$/.test(file) ||
    [
      '.gitignore',
      '.vercelignore',
      '.prettierignore',
      '.git-blame-ignore-revs',
      '.gitattributes',
      'public/robots.txt',
    ].includes(file)
  )
    return /(^|\s)#/m.test(source);
  return false;
}

test('repository sources and documentation contain no comments', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0');
  const found = [];
  for (const file of files) {
    if (!file || file.startsWith('public/vendor/') || /\.(woff2|webp|jpg|png)$/.test(file)) continue;
    if (hasComment(file, readFileSync(file, 'utf8'))) found.push(file);
  }
  assert.deepEqual(found, []);
});

test('the comment check distinguishes JavaScript syntax from text and URLs', () => {
  assert.equal(hasComment('example.js', "const url = 'https://example.test/*';"), false);
  for (const [file, source] of Object.entries({
    'a.js': 'let x; // comment',
    'b.js': '/** doc */',
    'a.sql': 'select 1 -- note',
    'a.html': '<!-- note -->',
    'inline.html': '<script>// note</script>',
    'a.md': '<!-- note -->',
    'a.css': '/* color */',
    'a.yml': 'key: value # note',
    'a.d.ts': '// type',
  }))
    assert.ok(hasComment(file, source), file);
});
