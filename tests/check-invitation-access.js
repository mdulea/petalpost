// Fails when publishing stops needing a confirmed account, or the one host access check of the tracker and invitation
// management routes lets in a stranger or keeps out the owner. Checks: a signed-out publish gets 401 and stores
// nothing; an unconfirmed account gets 403 with verify, and publishes once it confirms; the owner's session, in a
// browser without the management secret, lists the invitation under My invitations, opens its tracker with each party's
// personal secret, which still opens the party's personal link, and passes the access check of every tracker and
// management route; an accepted co-host passes every route except deletion and co-host management; a stranger
// account gets 403 on every route, and a request without a session gets 401 on
// each, also with the management secret, and another account's My invitations leaves the invitation out; on an
// invitation from before accounts, a stranger account with the management secret gets 403 on every route; a confirmed
// account claims that invitation once with its management secret, which lists it under My invitations and opens its
// tracker with the same personal links, a second claim by the owner with the same secret changes nothing and with
// another secret gets 403, and another account's claim with the same secret gets 403; a claim without a session gets
// 401, an unconfirmed account gets 403 with verify, a wrong secret gets 403 and leaves the invitation without an owner,
// and a missing invitation gets 404.
// Each test uses fresh accounts and ids in the shared migrated in-memory PGlite database of tests/api-setup.js.
// Run: pnpm exec node --test tests/check-invitation-access.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient } from '../public/js/api-client.js';
import { newId, newSecret } from '../public/js/rsvp.js';
import { guestListEvent, host, party, setup, signedIn } from './api-setup.js';

test('a signed-out host cannot publish, and nothing is stored', async () => {
  const { client } = await setup();
  const cred = host();
  const result = await client(newId()).publish(cred, party);
  assert.deepEqual(
    [result.status, result.message, (await client(newId()).loadEvent(cred.id)).status],
    [401, 'You are signed out. Sign in and try again.', 404],
  );
});

test('an unconfirmed host is asked to confirm the email address before the first publish', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api, { verify: false });
  const cred = host();
  const refused = await browser.publish(cred, party);
  assert.deepEqual(
    [refused.status, refused.data, (await browser.loadEvent(cred.id)).status],
    [403, { error: 'Confirm your email address before you publish your first invitation.', verify: true }, 404],
  );
  await browser.resendVerification();
  const link = api.outbox.messages.findLast((m) => m.to === email).text.match(/#token=(\S+)/)[1];
  assert.equal((await browser.verifyEmail(link)).status, 200);
  assert.equal((await browser.publish(cred, party)).status, 201);
});

test("the owner's session opens the tracker in a browser without the management secret", async () => {
  const { client, cred, parties, guests } = await guestListEvent({ parties: ['Familia Radu'] });
  const owner = client();
  const session = { id: cred.id, secret: null };
  const listed = await owner.loadInvitations();
  const tracker = await owner.loadResponses(session);
  const [ana] = parties;
  assert.deepEqual(
    {
      listed: listed.data.invitations.find((i) => i.id === cred.id)?.d.title,
      parties: tracker.data.parties.map(({ name, secret }) => [name, secret]),
      personal: (await guests.loadParty(cred.id, { id: ana.id, secret: tracker.data.parties[0].secret })).status,
    },
    { listed: 'Zoë turns 7', parties: [['Familia Radu', ana.personal.secret]], personal: 200 },
  );
});

// Each tracker and invitation-management call has valid inputs and an exact success result.
const OWNER_ONLY = new Set(['listCoHosts', 'createCoHostInvite', 'revokeCoHostInvite', 'removeCoHost', 'delete']);

/** @type {Record<string, [number | true, (client: any, cred: any, context: any) => Promise<any>]>} */
const ROUTES = {
  tracker: [200, (c, cred) => c.loadResponses(cred)],
  update: [204, (c, cred) => c.saveUpdate(cred, 'The party starts at 19:00')],
  deadline: [200, (c, cred) => c.setDeadline(cred, '2099-01-01')],
  mode: [200, (c, cred) => c.switchMode(cred, 'guestList')],
  attach: [204, (c, cred, { replyId, partyId }) => c.attachReply(cred, replyId, partyId)],
  addParty: [
    201,
    (c, cred, { seatPartyId }) => c.addParty(cred, seatPartyId, { name: 'Familia Dima', defaultSeats: 2 }),
  ],
  addParties: [true, (c, cred, { replyPartyId }) => c.addParties(cred, [{ id: replyPartyId, name: 'Familia Pop' }], 2)],
  link: [204, (c, cred, { partyId }) => c.changePartyLink(cred, partyId, 'regenerate')],
  rename: [204, (c, cred, { partyId }) => c.renameParty(cred, partyId, 'Familia Radu-Pop')],
  seats: [200, (c, cred, { seatPartyId }) => c.setPartySeats(cred, seatPartyId, { partySize: 2 })],
  hostReply: [
    201,
    (c, cred, { replyPartyId }) => c.saveHostPartyReply(cred, replyPartyId, { attending: true, partySize: 2 }),
  ],
  republish: [200, (c, cred, { invite }) => c.publish(cred, invite)],
  subEvents: [204, (c, cred, { partyId }) => c.setPartySubEvents(cred, [partyId], ['dinner'])],
  saveTable: [201, (c, cred, { tableId }) => c.saveTable(cred, tableId, { name: 'Table 1', capacity: 8 })],
  assignTable: [204, (c, cred, { partyId, tableId }) => c.assignParty(cred, partyId, tableId)],
  seating: [200, (c, cred) => c.setSeatingPublished(cred, true)],
  removeTable: [204, (c, cred, { tableId }) => c.removeTable(cred, tableId, 1)],
  removeParty: [204, (c, cred, { partyId }) => c.deleteParty(cred, partyId)],
  eventDraft: [200, (c, cred) => c.loadEventDraft(cred.id)],
  saveEventDraft: [
    200,
    (c, cred, { invite }) => c.saveDraft(newId(), invite, { id: cred.id, version: (cred.version ?? 1) + 1 }),
  ],
  listCoHosts: [200, (c, cred) => c.listCoHosts(cred)],
  listWishes: [200, (c, cred) => c.loadHostWishes(cred)],
  shareWishes: [204, (c, cred) => c.setWishesVisible(cred, true)],
  hideWish: [204, (c, cred, { wishId }) => c.setWishHidden(cred, wishId, true)],
  createCoHostInvite: [201, (c, cred) => c.createCoHostInvite(cred)],
  revokeCoHostInvite: [204, (c, cred, { inviteId }) => c.revokeCoHostInvite(cred, inviteId)],
  removeCoHost: [204, (c, cred, { accountId }) => c.removeCoHost(cred, accountId)],
  end: [204, (c, cred) => c.endEvent(cred)],
  delete: [204, (c, cred) => c.deleteEvent(cred)],
};

// A client whose requests carry the Authorization header of secret, and the cookie header of cookie when given.
const withSecret = (raw, secret, cookie = undefined) =>
  createClient((path, init = {}) =>
    raw(path, {
      ...init,
      headers: { ...init.headers, 'x-real-ip': newId(), authorization: `Bearer ${secret}`, ...(cookie && { cookie }) },
    }),
  );

// Removes the owner and the link key of the invitation id, as on an invitation published before accounts.
const withoutOwner = (db, id) => db.query('update events set owner_id = null, link_key = null where id = $1', [id]);

async function trackerFixture() {
  const { client, cred, guests, invite, raw, tracker: owner } = await guestListEvent();
  const reply = host();
  assert.equal((await owner.switchMode(cred, 'open')).status, 200);
  assert.equal((await guests.saveReply(cred.id, reply, { name: 'Radu', attending: true, partySize: 2 })).status, 201);
  const switched = await owner.switchMode(cred, 'guestList');
  assert.equal(switched.status, 200);
  const partyId = newId();
  assert.equal((await owner.addParty(cred, partyId, { name: 'Familia Radu', defaultSeats: 2 })).status, 201);

  const api = await setup();
  const { browser: coHost } = await signedIn(api);
  const invited = await owner.createCoHostInvite(cred);
  assert.equal((await coHost.acceptCoHostInvite(cred.id, invited.data.token)).status, 204);
  const pending = await owner.createCoHostInvite(cred);
  const { data } = await owner.listCoHosts(cred);
  const wishId = newId();
  assert.equal(
    (await guests.leaveWish(cred.id, wishId, { name: 'Radu', text: 'All the best!', browser: newSecret() })).status,
    201,
  );
  const context = {
    invite: {
      ...invite,
      d: { ...invite.d, subEvents: [{ id: 'dinner', name: 'Dinner', date: '', time: '', venue: '' }] },
    },
    partyId,
    seatPartyId: newId(),
    replyPartyId: newId(),
    replyId: reply.id,
    tableId: newId(),
    inviteId: pending.data.id,
    wishId,
    accountId: data.members[0].id,
  };
  return {
    owner,
    coHost,
    session: { id: cred.id, version: switched.data.version },
    context,
    stranger: (await signedIn(api)).browser,
    nobody: client(newId()),
    secretOnly: withSecret(raw, cred.secret),
  };
}

test('the owner can use every tracker route and unaffiliated requests are refused', async () => {
  const { owner, stranger, nobody, secretOnly, context, session } = await trackerFixture();
  for (const [name, [success, call]] of Object.entries(ROUTES)) {
    assert.equal((await call(stranger, session, context)).status, 403, name + ' from a stranger');
    assert.equal((await call(nobody, session, context)).status, 401, name + ' without a session');
    assert.equal((await call(secretOnly, session, context)).status, 401, name + ' with only the management secret');
    const result = await call(owner, session, context);
    assert.equal(result.status ?? (result.ok && result.added === 1), success, name + ' as owner: ' + result.message);
  }
  assert.equal((await nobody.loadEvent(session.id)).status, 410);
  assert.deepEqual((await stranger.loadInvitations()).data.invitations, []);
});

test('a co-host can use every tracker route except owner-only actions', async () => {
  const { owner, coHost, context, session } = await trackerFixture();
  for (const [name, [success, call]] of Object.entries(ROUTES)) {
    const result = await call(coHost, session, context);
    const expected = OWNER_ONLY.has(name) ? 403 : success;
    assert.equal(result.status ?? (result.ok && result.added === 1), expected, name + ' as co-host: ' + result.message);
  }
  assert.equal((await owner.loadResponses(session)).status, 200);
});

test('a stranger account with the management secret of an invitation without an owner is refused on every route', async () => {
  const event = await guestListEvent({ parties: ['Familia Radu'] });
  await withoutOwner(event.db, event.cred.id);
  const context = {
    invite: event.invite,
    partyId: event.parties[0].id,
    tableId: newId(),
    replyId: newId(),
    replyPartyId: newId(),
    seatPartyId: newId(),
    inviteId: newId(),
    accountId: newId(),
    wishId: newId(),
  };
  const stranger = await signedIn(await setup());
  const cookie = [...stranger.browser.jar].map(([name, value]) => `${name}=${value}`).join('; ');
  const holder = withSecret(event.raw, event.cred.secret, cookie);
  const statuses = {};
  for (const [name, [, call]] of Object.entries(ROUTES))
    statuses[name] = (await call(holder, event.cred, context)).status;
  assert.deepEqual(statuses, Object.fromEntries(Object.keys(ROUTES).map((name) => [name, 403])));
});

test('a confirmed account claims an invitation without an owner once, and keeps its personal links', async () => {
  const event = await guestListEvent({ parties: ['Familia Radu'] });
  await withoutOwner(event.db, event.cred.id);
  const [radu] = event.parties;
  const api = await setup();
  const { browser: claimer } = await signedIn(api);
  const { browser: other } = await signedIn(api);
  const before = await claimer.loadResponses(event.cred);
  const claimed = await claimer.claimInvitation(event.cred);
  const tracker = await claimer.loadResponses(event.cred);
  assert.deepEqual(
    {
      before: before.status,
      claimed: claimed.status,
      listed: (await claimer.loadInvitations()).data.invitations.map(({ id }) => id),
      parties: tracker.data.parties.map(({ name, secret }) => [name, secret]),
      personal: (await event.guests.loadParty(event.cred.id, radu.personal)).status,
      again: (await claimer.claimInvitation(event.cred)).status,
      againWrongSecret: (await claimer.claimInvitation({ id: event.cred.id, secret: newSecret() })).status,
      taken: [(await other.claimInvitation(event.cred)).status, (await other.claimInvitation(event.cred)).message],
      otherTracker: (await other.loadResponses(event.cred)).status,
    },
    {
      before: 403,
      claimed: 204,
      listed: [event.cred.id],
      parties: [['Familia Radu', radu.personal.secret]],
      personal: 200,
      again: 204,
      againWrongSecret: 403,
      taken: [
        403,
        'This management link no longer works, because the invitation belongs to an account. ' +
          'Sign in with that account to open it.',
      ],
      otherTracker: 403,
    },
  );
});

test('a claim needs a session, a confirmed address and the right management secret', async () => {
  const { db, client, raw, cred } = await guestListEvent();
  await withoutOwner(db, cred.id);
  const api = await setup();
  const unconfirmed = (await signedIn(api, { verify: false })).browser;
  const { browser: host } = await signedIn(api);
  const wrong = await host.claimInvitation({ id: cred.id, secret: newSecret() });
  const refused = await unconfirmed.claimInvitation(cred);
  assert.deepEqual(
    {
      signedOut: (await client(newId()).claimInvitation(cred)).status,
      noSecret: (await raw(`/api/events/${cred.id}/claim`, { method: 'POST', body: '{}' })).status,
      unconfirmed: [refused.status, refused.data],
      wrong: [wrong.status, wrong.message],
      missing: (await host.claimInvitation({ id: newId(), secret: cred.secret })).status,
      claimed: (await host.claimInvitation(cred)).status,
    },
    {
      signedOut: 401,
      noSecret: 401,
      unconfirmed: [
        403,
        { error: 'Confirm your email address before you add this invitation to your account.', verify: true },
      ],
      wrong: [403, 'This link does not give access to this invitation.'],
      missing: 404,
      claimed: 204,
    },
  );
});
