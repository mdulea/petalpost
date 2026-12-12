// Fails when the Help page search misses a question that holds every query word in any order, case or diacritics, or
// matches one that lacks a word.
// Run: pnpm exec node tests/check-help-search.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesSearch } from '../public/js/help-search.js';

test('a question matches when it holds every query word, in any order and case', () => {
  const text = 'Do guests need an account? No. Guests reply from the invitation link.';
  assert.equal(matchesSearch(text, ''), true);
  assert.equal(matchesSearch(text, '  '), true);
  assert.equal(matchesSearch(text, 'ACCOUNT guests'), true);
  assert.equal(matchesSearch(text, 'invit'), true);
  assert.equal(matchesSearch(text, 'account password'), false);
});

test('a Romanian question matches with or without diacritics, in comma or cedilla form', () => {
  const text = 'Cum văd confirmările? Deschide pagina de urmărire.';
  assert.equal(matchesSearch(text, 'confirmari'), true);
  assert.equal(matchesSearch(text, 'Confirmările urmărire'), true);
  assert.equal(matchesSearch('Ştergere', 'ștergere'), true);
});
