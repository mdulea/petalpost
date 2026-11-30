// Fails when an invitation draft stops following its account or reaches anyone else. Checks: a draft saved in one
// browser opens with its latest save in another browser of the same account and in the account's draft list; a
// stranger account cannot read, overwrite or delete it, and a signed-out request gets 401; a draft of changes to a
// published invitation leaves the invitation unchanged until the host publishes it, and publishing deletes the draft;
// an account keeps one draft of each invitation; a draft cannot name an invitation the account does not manage;
// publishing a new draft deletes it; deleting a draft removes it; deleting the account deletes its drafts; a draft
// that publishing would refuse gets 400; an account holds at most DRAFTS_LIMIT drafts. The draft stores of
// public/js/drafts.js: signing in moves this browser's drafts to the account under their ids and clears the browser
// copy, and a draft of changes to an invitation the account does not manage moves as a new draft; the account store
// sends saves in order, and a change made while a publish is in flight saves as a draft of changes to the published
// invitation; the editor opens a draft by ?draft= or ?event=, opens a new invitation with a message when the draft is
// gone, and falls back to the browser draft when the session has ended; the account export holds the drafts.
// Each test uses fresh accounts and ids in the shared migrated in-memory PGlite database of tests/api-setup.js.
// Run: pnpm exec node --test tests/check-drafts.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accountDrafts, browserDrafts, moveBrowserDrafts, openAccountDraft } from '../public/js/drafts.js';
import { getTemplate } from '../public/js/templates.js';
import { makeInviteData, openInvite, savePublishedEvent } from '../public/js/invite.js';
import { newId } from '../public/js/rsvp.js';
import { DRAFTS_LIMIT } from '../server/routes/drafts.js';
import { host, party, PASSWORD, setup, signedIn } from './api-setup.js';

const draft = (title) => ({ t: 'birthday', d: makeInviteData(getTemplate('birthday'), { title }) });

// Two browsers signed in to one confirmed account.
async function twoBrowsers() {
  const api = await setup();
  const { email, browser: first } = await signedIn(api);
  const second = api.browser(newId());
  assert.equal((await second.signInAccount(email, PASSWORD)).status, 200);
  return { api, first, second };
}

test('a draft opens with its latest save in another browser of the account', async () => {
  const { first, second } = await twoBrowsers();
  const id = newId();
  assert.equal((await first.saveDraft(id, draft('Zoe turns 3'))).status, 200);
  assert.equal((await first.saveDraft(id, draft('Zoe turns 30'))).status, 200);
  const opened = await second.loadDraft(id);
  const listed = await second.loadDrafts();
  assert.deepEqual(
    [opened.data.d.title, opened.data.eventId, listed.data.drafts.map((d) => [d.id, d.d.title, d.eventId])],
    ['Zoe turns 30', null, [[id, 'Zoe turns 30', null]]],
  );
});

test('a stranger cannot read, overwrite or delete a draft, and a signed-out request gets 401', async () => {
  const api = await setup();
  const { browser: owner } = await signedIn(api);
  const { browser: stranger } = await signedIn(api);
  const id = newId();
  await owner.saveDraft(id, draft('Zoe turns 30'));
  assert.deepEqual(
    [
      (await stranger.loadDraft(id)).status,
      (await stranger.saveDraft(id, draft('Taken'))).status,
      (await stranger.deleteDraft(id)).status,
      (await stranger.loadDrafts()).data.drafts,
      (await api.client(newId()).loadDraft(id)).status,
      (await api.client(newId()).loadDrafts()).status,
      (await owner.loadDraft(id)).data.d.title,
    ],
    [404, 404, 204, [], 401, 401, 'Zoe turns 30'],
  );
});

test('a draft of changes leaves the invitation unchanged until the host publishes it', async () => {
  const { client } = await setup();
  const owner = client();
  const cred = host();
  cred.version = (await owner.publish(cred, party)).data.version;
  const id = newId();
  const changed = { t: party.t, d: { ...party.d, title: 'Zoë turns 8' } };
  assert.equal((await owner.saveDraft(id, changed, { id: cred.id, version: cred.version })).status, 200);
  const before = await client(newId()).loadEvent(cred.id);
  const opened = await owner.loadEventDraft(cred.id);
  assert.deepEqual(
    [before.data.d.title, opened.data.draftId, opened.data.d.title, opened.data.version],
    [party.d.title, id, 'Zoë turns 8', cred.version],
  );
  assert.equal((await owner.publish(cred, changed, id)).status, 200);
  const after = await owner.loadEventDraft(cred.id);
  assert.deepEqual(
    [
      (await client(newId()).loadEvent(cred.id)).data.d.title,
      (await owner.loadDraft(id)).status,
      after.data.draftId,
      after.data.d.title,
      after.data.version,
    ],
    ['Zoë turns 8', 404, null, 'Zoë turns 8', cred.version + 1],
  );
});

test('an account keeps one draft of each invitation and only of invitations it manages', async () => {
  const { client } = await setup();
  const owner = client();
  const cred = host();
  await owner.publish(cred, party);
  const event = { id: cred.id, version: 1 };
  const [earlier, later] = [newId(), newId()];
  await owner.saveDraft(earlier, draft('First try'), event);
  await owner.saveDraft(later, draft('Second try'), event);
  const { client: other } = await setup();
  assert.deepEqual(
    [
      (await owner.loadDraft(earlier)).status,
      (await owner.loadEventDraft(cred.id)).data.draftId,
      (await other().saveDraft(newId(), draft('Not mine'), event)).status,
      (await other().loadEventDraft(cred.id)).status,
      (await owner.saveDraft(newId(), draft('Bad version'), { id: cred.id, version: 0 })).status,
    ],
    [404, later, 403, 403, 400],
  );
});

test('publishing a new draft deletes it, and deleting a draft removes it', async () => {
  const { client } = await setup();
  const owner = client();
  const [published, deleted] = [newId(), newId()];
  await owner.saveDraft(published, party);
  await owner.saveDraft(deleted, draft('Not this one'));
  assert.equal((await owner.publish(host(), party, published)).status, 201);
  assert.equal((await owner.deleteDraft(deleted)).status, 204);
  assert.deepEqual(
    [
      (await owner.loadDraft(published)).status,
      (await owner.loadDraft(deleted)).status,
      (await owner.loadDrafts()).data,
    ],
    [404, 404, { drafts: [] }],
  );
});

test('deleting the account deletes its drafts', async () => {
  const { db, client } = await setup();
  const owner = client();
  const cred = host();
  await owner.publish(cred, party);
  await owner.saveDraft(newId(), draft('New one'));
  await owner.saveDraft(newId(), party, { id: cred.id, version: 1 });
  const { rows } = await db.query('select account_id from drafts where event_id = $1', [cred.id]);
  await db.query('delete from accounts where id = $1', [rows[0].account_id]);
  const left = await db.query('select count(*)::int as count from drafts where account_id = $1', [rows[0].account_id]);
  assert.equal(left.rows[0].count, 0);
});

test('a draft that publishing would refuse gets 400', async () => {
  const { raw, hostCookie } = await setup();
  const put = (body) =>
    raw(`/api/drafts/${newId()}`, { method: 'PUT', headers: { cookie: hostCookie }, body: JSON.stringify(body) });
  assert.deepEqual(
    [
      (await put({ t: 'nope', d: party.d })).status,
      (await put({ t: party.t, d: { ...party.d, extra: 1 } })).status,
      (await put({ ...party, event: { id: 'short', version: 1 } })).status,
    ],
    [400, 400, 400],
  );
});

test(`an account holds at most ${DRAFTS_LIMIT} drafts`, async () => {
  const { client } = await setup();
  const owner = client();
  const ids = Array.from({ length: DRAFTS_LIMIT }, newId);
  for (const id of ids) assert.equal((await owner.saveDraft(id, party)).status, 200);
  const refused = await owner.saveDraft(newId(), party);
  assert.deepEqual(
    [refused.status, refused.message, (await owner.saveDraft(ids[0], draft('Still saves'))).status],
    [409, `You already have ${DRAFTS_LIMIT} drafts. Publish or delete one in My invitations and try again.`, 200],
  );
});

// A Map with the localStorage shape.
const memory = () => {
  const items = new Map();
  return {
    items,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => items.set(k, String(v)),
    removeItem: (k) => items.delete(k),
  };
};

// A browser draft of the editor in lang, saved the way the editor saves it before the host leaves to sign in.
function browserDraft(storage, title, lang = 'en', publishedEvent = null) {
  const state = { ...openInvite({ search: '?t=birthday', lang }), publishedEvent };
  state.d.title = title;
  const search = browserDrafts(storage, lang).returnAddress(state);
  if (publishedEvent) savePublishedEvent(state, storage, lang);
  return { state, search };
}

test("signing in moves this browser's drafts to the account and clears the browser copy", async () => {
  const { client } = await setup();
  const owner = client();
  const storage = memory();
  const en = browserDraft(storage, 'Zoe turns 30');
  const ro = browserDraft(storage, 'Ana împlinește 30', 'ro');
  await moveBrowserDrafts(owner, storage);
  assert.deepEqual(
    [
      en.search,
      (await owner.loadDraft(en.state.draftId)).data.d.title,
      (await owner.loadDraft(ro.state.draftId)).data.d.title,
      storage.items.size,
    ],
    [`?draft=${en.state.draftId}`, 'Zoe turns 30', 'Ana împlinește 30', 0],
  );
});

test('a browser draft of changes moves with its invitation, or as a new draft for an invitation of another account', async () => {
  const { client } = await setup();
  const owner = client();
  const cred = host();
  cred.version = (await owner.publish(cred, party)).data.version;
  const storage = memory();
  const changes = browserDraft(storage, 'Zoë turns 8', 'en', cred);
  await moveBrowserDrafts(owner, storage);
  const { client: other } = await setup();
  const foreign = memory();
  const orphan = browserDraft(foreign, 'Not mine', 'en', cred);
  await moveBrowserDrafts(other(), foreign);
  assert.deepEqual(
    [
      changes.search,
      (await owner.loadEventDraft(cred.id)).data.d.title,
      (await other().loadDraft(orphan.state.draftId)).data.eventId,
      [storage.items.size, foreign.items.size],
    ],
    [`?event=${cred.id}`, 'Zoë turns 8', null, [0, 0]],
  );
});

test('the account store saves in order, and a change during a publish becomes a draft of changes', async () => {
  const { client } = await setup();
  const owner = client();
  const addresses = [];
  const drafts = accountDrafts(owner, { onAddress: (search) => addresses.push(search), onFailed: assert.fail });
  const state = { ...openInvite({ search: '?t=birthday' }), publishedEvent: null };
  for (const title of ['Z', 'Zo', 'Zoe']) {
    state.d.title = title;
    drafts.save(state);
  }
  const first = state.draftId;
  const cred = host();
  state.publishedEvent = cred;
  await drafts.publish(state, async (draftId) => {
    assert.equal((await owner.loadDraft(draftId)).data.d.title, 'Zoe');
    // The request body holds the state as the publish starts, and the host edits while it is in flight.
    const request = owner.publish(cred, state, draftId);
    state.d.title = 'Zoe turns 30';
    drafts.save(state);
    const result = await request;
    state.publishedEvent = { ...cred, version: result.data.version };
    drafts.keepEvent(state);
    return result;
  });
  // A publish that runs no request waits for the held save.
  await drafts.publish(state, async () => ({ ok: false }));
  assert.deepEqual(
    [
      addresses,
      (await owner.loadDraft(first)).status,
      (await owner.loadEvent(cred.id)).data.d.title,
      (await owner.loadEventDraft(cred.id)).data.d.title,
    ],
    [[`?draft=${first}`, `?event=${cred.id}`, `?event=${cred.id}`], 404, 'Zoe', 'Zoe turns 30'],
  );
});

test('the editor opens an account draft by its address', async () => {
  const api = await setup();
  const owner = api.client();
  const cred = host();
  cred.version = (await owner.publish(cred, party)).data.version;
  const id = newId();
  await owner.saveDraft(id, draft('Zoe turns 30'));
  const byDraft = await openAccountDraft(owner, `?draft=${id}`, 'en');
  const byEvent = await openAccountDraft(owner, `?event=${cred.id}`, 'en');
  const gone = await openAccountDraft(owner, `?draft=${newId()}&t=wedding`, 'en');
  assert.deepEqual(
    {
      byDraft: [byDraft.state.draftId, byDraft.state.d.title, byDraft.state.publishedEvent, byDraft.notice],
      byEvent: [byEvent.state.draftId, byEvent.state.d.title, byEvent.state.publishedEvent],
      gone: [gone.state.draftId, gone.state.t, gone.notice],
      signedOut: await openAccountDraft(api.client(newId()), `?draft=${id}`, 'en'),
    },
    {
      byDraft: [id, 'Zoe turns 30', null, null],
      byEvent: [undefined, party.d.title, { id: cred.id, secret: null, version: cred.version }],
      gone: [undefined, 'wedding', 'This draft no longer exists. It may have been published or deleted.'],
      signedOut: null,
    },
  );
});

test("the account export holds the account's drafts", async () => {
  const { client } = await setup();
  const owner = client();
  const cred = host();
  await owner.publish(cred, party);
  const [fresh, changes] = [newId(), newId()];
  await owner.saveDraft(fresh, draft('New one'));
  await owner.saveDraft(changes, party, { id: cred.id, version: 1 });
  const { data } = await owner.exportAccount();
  assert.deepEqual(
    data.drafts.map((d) => [d.id, d.d.title, d.eventId, typeof d.updatedAt]).sort(),
    [
      [changes, party.d.title, cred.id, 'string'],
      [fresh, 'New one', null, 'string'],
    ].sort(),
  );
});
