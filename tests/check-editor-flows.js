import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyGuestLink, resolveGuestLoad, shouldReloadOnHashChange } from '../public/js/guest-route.js';
import { browserDrafts, accountDrafts } from '../public/js/drafts.js';
import { newId, newSecret } from '../public/js/rsvp.js';

test('a queued edit is published and a later edit stays private on the published version', async () => {
  const saving = Promise.withResolvers();
  const sending = Promise.withResolvers();
  const started = Promise.withResolvers();
  const state = { t: 'birthday', d: { title: 'First' } };
  const saved = [];
  const drafts = accountDrafts(
    {
      async saveDraft(id, record, event) {
        saved.push([record.d.title, event]);
        await saving.promise;
        return { ok: true };
      },
    },
    { onAddress: () => {}, onFailed: assert.fail },
  );
  drafts.save(state);
  const publishing = drafts.publish(state, async (cred, copy) => {
    started.resolve(cred.id);
    await sending.promise;
    assert.equal(copy.d.title, 'Queued');
    return { ok: true, data: { version: 1 } };
  });
  state.d.title = 'Queued';
  drafts.save(state);
  saving.resolve(undefined);
  const id = await started.promise;
  state.d.title = 'Private';
  sending.resolve(undefined);
  assert.equal((await publishing).changed, true);
  await drafts.flush();
  assert.deepEqual(saved.at(-1), ['Private', { id, version: 1 }]);
  assert.equal(drafts.returnAddress(state), `?event=${id}`);
});

test('retry keeps the invitation, warns on conflict and detaches ended or deleted invitations', async () => {
  for (const status of [404, 410]) {
    const drafts = browserDrafts(null, 'en');
    const state = { t: 'birthday', d: { title: 'First' }, publishedEvent: null };
    const publish = (status, version = null) =>
      drafts.publish(state, async () => ({ ok: status === 200, status, data: { version }, message: 'Notice' }));
    assert.equal((await publish(503)).statusKind, 'error');
    const id = state.publishedEvent.id;
    assert.equal((await publish(404)).statusKind, 'error');
    assert.equal((await publish(200, 1)).statusKind, 'published');
    assert.equal(state.publishedEvent.id, id);
    const conflict = await publish(409, 3);
    assert.deepEqual([conflict.changed, conflict.message, state.publishedEvent.version], [true, 'Notice', 3]);
    assert.equal((await publish(200, 4)).statusKind, 'updated');
    assert.equal(state.publishedEvent.id, id);
    assert.equal((await publish(status)).statusKind, status === 410 ? 'ended' : 'deleted');
    assert.equal(state.publishedEvent, null);
    await publish(200, 1);
    assert.notEqual(state.publishedEvent.id, id);
  }
});

test('sign-in and email confirmation return to the same draft', async () => {
  const drafts = browserDrafts(null, 'en');
  const state = { t: 'birthday', d: {} };
  const address = drafts.returnAddress(state);
  assert.match(address, /^\?draft=/);
  for (const [status, verify, expected] of [
    [401, false, 'signIn'],
    [403, true, 'verify'],
    [403, false, 'error'],
  ]) {
    const result = await drafts.publish(state, async () => ({ ok: false, status, data: { verify } }));
    assert.equal(result.statusKind, expected);
    assert.equal(drafts.returnAddress(state), address);
  }
});

test('classifyGuestLink and resolveGuestLoad handle all five guest link modes and error states', () => {
  const eventId = newId();
  const id = newId();
  const secret = newSecret();

  const viewRoute = classifyGuestLink({ eventId, hash: `#v=${id}.${secret}` });
  assert.deepEqual(viewRoute, { kind: 'view', eventId, credential: { id, secret } });
  assert.deepEqual(resolveGuestLoad(viewRoute, { ok: true, status: 200, data: { name: 'Sam' } }), {
    kind: 'view',
    data: { name: 'Sam' },
  });
  assert.deepEqual(resolveGuestLoad(viewRoute, { ok: false, status: 410, message: 'Ended.' }), {
    kind: 'unavailable',
    heading: 'ended',
    message: 'Ended.',
  });

  const personalRoute = classifyGuestLink({ eventId, hash: `#p=${id}.${secret}` });
  assert.deepEqual(personalRoute, { kind: 'personal', eventId, credential: { id, secret } });
  assert.deepEqual(resolveGuestLoad(personalRoute, { ok: false, status: 404, message: 'Bad link.' }), {
    kind: 'unavailable',
    heading: 'loadFailed',
    message: 'Bad link.',
  });

  assert.deepEqual(classifyGuestLink({ eventId, hash: '#p=short' }), {
    kind: 'malformedParty',
    eventId,
    prefix: 'p=',
  });
  assert.deepEqual(classifyGuestLink({ eventId, hash: '#v=' }), {
    kind: 'malformedParty',
    eventId,
    prefix: 'v=',
  });

  const plainRoute = classifyGuestLink({ eventId, hash: '' });
  const editRoute = classifyGuestLink({ eventId, hash: `#r=${id}.${secret}` });
  const guestListData = { t: 'birthday', d: { mode: 'guestList' } };
  assert.deepEqual(resolveGuestLoad(plainRoute, { ok: true, status: 200, data: guestListData }), {
    kind: 'guestListPublic',
    data: guestListData,
    showReplyLinkUnavailable: false,
  });
  assert.deepEqual(resolveGuestLoad(editRoute, { ok: true, status: 200, data: guestListData }), {
    kind: 'guestListPublic',
    data: guestListData,
    showReplyLinkUnavailable: true,
  });

  const openData = { t: 'birthday', d: { mode: 'open' } };
  assert.deepEqual(resolveGuestLoad(plainRoute, { ok: true, status: 200, data: openData }), {
    kind: 'openForm',
    data: openData,
    loadReplyCredential: null,
  });
  assert.deepEqual(resolveGuestLoad(editRoute, { ok: true, status: 200, data: openData }), {
    kind: 'openForm',
    data: openData,
    loadReplyCredential: { id, secret },
  });
  assert.deepEqual(resolveGuestLoad(plainRoute, { ok: false, status: 404, message: 'Missing.' }), {
    kind: 'error',
    heading: 'missing',
    message: 'Missing.',
  });
  assert.deepEqual(resolveGuestLoad(plainRoute, { ok: false, status: 410, message: 'Ended.' }), {
    kind: 'error',
    heading: 'ended',
    message: 'Ended.',
  });
  assert.deepEqual(resolveGuestLoad(plainRoute, { ok: false, status: 503, message: 'Down.' }), {
    kind: 'error',
    heading: 'loadFailed',
    message: 'Down.',
  });

  assert.equal(shouldReloadOnHashChange(plainRoute, '#preview'), false);
  assert.equal(shouldReloadOnHashChange(plainRoute, '#p=abc'), true);
  assert.equal(shouldReloadOnHashChange(plainRoute, '#r=abc'), true);
  assert.equal(shouldReloadOnHashChange(personalRoute, ''), true);
  assert.equal(shouldReloadOnHashChange(editRoute, ''), true);
});
