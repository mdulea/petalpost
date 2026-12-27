// Checks the draft of a reply that a guest has not sent: it survives a reload, belongs to one version of the saved
// reply, and never breaks the form when storage is blocked or holds something else.
// Run: pnpm exec node tests/check-reply-draft.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { replyDraft } from '../public/js/reply-draft.js';

const memory = () => {
  const items = new Map();
  return /** @type {any} */ ({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  });
};
const values = { attending: true, partySize: 2, note: 'With love' };

test('a draft loads for the same reply and version until it is cleared', () => {
  const storage = memory();
  replyDraft(storage, 'event:party').save(values);
  const again = replyDraft(storage, 'event:party');
  assert.deepEqual(again.load(), values);
  assert.equal(again.load(1), null);
  assert.equal(replyDraft(storage, 'event:other').load(), null);
  again.clear();
  assert.equal(again.load(), null);
});

test('blocked storage and foreign values give no draft', () => {
  const blocked = replyDraft(null, 'event');
  blocked.save(values);
  blocked.clear();
  assert.equal(blocked.load(), null);
  for (const stored of ['{', 'null', '7', '{"version":null}', '{"version":null,"values":"x"}']) {
    const storage = memory();
    storage.setItem('petalpost-reply:event', stored);
    assert.equal(replyDraft(storage, 'event').load(), null);
  }
});
