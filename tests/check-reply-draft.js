import assert from 'node:assert/strict';
import { test } from 'node:test';
import { replyDraft } from '../public/js/reply-draft.js';

const memory = () => {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
};
const values = { attending: true, partySize: 2, note: 'With love' };

for (const personal of [false, true]) {
  const mode = personal ? 'personal' : 'open';
  test(`${mode} edits survive failed sends in this tab until saved or withdrawn`, () => {
    const storage = memory();
    const open = (id = 'one', event = 'event', tab = storage) =>
      replyDraft(event, { storage: tab, ...(personal ? { partyId: id } : { replyId: id }) });
    const first = personal ? open() : replyDraft('event', { storage });
    first.save(values);
    first.sending(values, personal ? undefined : 'one');
    if (!personal) assert.equal(replyDraft('event', { storage }).load(), null);
    const retry = open();
    assert.deepEqual(retry.load(), values);
    assert.equal(open('two').load(), null);
    assert.equal(open('one', 'other').load(), null);
    assert.equal(open('one', 'event', memory()).load(), null);
    retry.sending(values, personal ? undefined : 'one');
    retry.saved(1);
    assert.equal(open().load(), null);
    retry.save(values);
    assert.deepEqual(open().load(1), values);
    assert.equal(open().load(1, true), null);
    retry.withdrawn();
    assert.equal(open().load(1), null);
    retry.save(values);
    assert.deepEqual((personal ? open() : replyDraft('event', { storage })).load(), values);
  });

  test(`${mode} edits never replace a newer reply`, () => {
    const storage = memory();
    const open = () => replyDraft('event', { storage, ...(personal ? { partyId: 'one' } : { replyId: 'one' }) });
    const draft = open();
    draft.load(1);
    draft.save(values);
    assert.equal(open().load(2), null);
    assert.equal(open().load(1), null);
  });
}

test('blocked storage and foreign values leave replying usable', () => {
  for (const storage of [
    null,
    ...['{', 'null', '7', '{"version":null}', '{"version":null,"values":"x"}'].map((value) => ({
      getItem: () => value,
    })),
  ]) {
    const draft = replyDraft('event', { storage });
    assert.equal(draft.load(), null);
    draft.save(values);
    draft.sending(values, 'one');
    draft.saved(1);
    draft.withdrawn();
  }
});
