// Fails when a DOM-free module fails to load in Node or references the browser globals document or window.
// DOM_FREE is the list of DOM-free modules: the browser, scripts/ and server/ share them, and the Node checks run them.
// Run: pnpm exec node tests/check-dom-free.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Linter } from 'eslint';

const DOM_FREE = [
  'public/js/api-client.js',
  'public/js/audiences.js',
  'public/js/card-layout.js',
  'public/js/countdown.js',
  'public/js/csv.js',
  'public/js/drafts.js',
  'public/js/envelope.js',
  'public/js/favorites.js',
  'public/js/glyphs.js',
  'public/js/guest-import.js',
  'public/js/guest-list.js',
  'public/js/guest-markup.js',
  'public/js/guest-route.js',
  'public/js/help-search.js',
  'public/js/i18n.js',
  'public/js/invite.js',
  'public/js/motion.js',
  'public/js/overview.js',
  'public/js/publish-recovery.js',
  'public/js/reply-draft.js',
  'public/js/reply-format.js',
  'public/js/rsvp.js',
  'public/js/seating.js',
  'public/js/share-checks.js',
  'public/js/templates.js',
  'public/js/templates-ro.js',
  'public/js/tracker/batch-parties.js',
  'public/js/tracker/coordinator.js',
];

const linter = new Linter();
/** @type {import('eslint').Linter.Config} */
const config = {
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  rules: { 'no-restricted-globals': ['error', 'document', 'window'] },
};

for (const file of DOM_FREE) {
  test(`${file} loads in Node and references neither document nor window`, async () => {
    const url = new URL(`../${file}`, import.meta.url);
    await import(url.href);
    const messages = linter.verify(readFileSync(url, 'utf8'), config, file);
    assert.deepEqual(
      messages.map(({ line, message }) => `${file}:${line} ${message}`),
      [],
    );
  });
}
