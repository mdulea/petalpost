// The published English and Romanian legal pages expose a dated document and a working section outline.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

for (const file of ['privacy.html', 'terms.html', 'ro/confidentialitate.html', 'ro/termeni.html']) {
  test(`${file} links to every legal section in document order`, () => {
    const html = readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    assert.match(main, /<time datetime="\d{4}-\d{2}-\d{2}">/);
    const outline = main.match(/<nav\b[^>]*class="guide-outline"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(outline);
    const headings = [...main.matchAll(/<h2 id="([^"]+)">/g)].map((match) => match[1]);
    assert.ok(headings.length > 3);
    assert.deepEqual(
      [...outline.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]),
      headings,
    );
  });
}
