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

const OWNER_ONLY = new Set(['listCoHosts', 'createCoHostInvite', 'revokeCoHostInvite', 'removeCoHost', 'delete']);

const route = (success, call) => ({ success, call });
const routes = {
  tracker: route(200, (c, cred) => c.loadResponses(cred)),
  update: route(204, (c, cred) => c.saveUpdate(cred, 'The party starts at 19:00')),
  deadline: route(200, (c, cred) => c.setDeadline(cred, '2099-01-01')),
  mode: route(200, (c, cred) => c.switchMode(cred, 'guestList')),
  attach: route(204, (c, cred, { replyId, partyId }) => c.attachReply(cred, replyId, partyId)),
  addParty: route(201, (c, cred, { seatPartyId }) =>
    c.addParty(cred, seatPartyId, { name: 'Familia Dima', defaultSeats: 2 }),
  ),
  addParties: route(true, (c, cred, { replyPartyId }) =>
    c.addParties(cred, [{ id: replyPartyId, name: 'Familia Pop' }], 2),
  ),
  link: route(204, (c, cred, { partyId }) => c.changePartyLink(cred, partyId, 'regenerate')),
  rename: route(204, (c, cred, { partyId }) => c.renameParty(cred, partyId, 'Familia Radu-Pop')),
  seats: route(200, (c, cred, { seatPartyId }) => c.setPartySeats(cred, seatPartyId, { partySize: 2 })),
  hostReply: route(201, (c, cred, { replyPartyId }) =>
    c.saveHostPartyReply(cred, replyPartyId, { attending: true, partySize: 2 }),
  ),
  republish: route(200, (c, cred, { invite }) => c.publish(cred, invite)),
  subEvents: route(204, (c, cred, { partyId }) => c.setPartySubEvents(cred, [partyId], ['dinner'])),
  saveTable: route(201, (c, cred, { tableId }) => c.saveTable(cred, tableId, { name: 'Table 1', capacity: 8 })),
  assignTable: route(204, (c, cred, { partyId, tableId }) => c.assignParty(cred, partyId, tableId)),
  seating: route(200, (c, cred) => c.setSeatingPublished(cred, true)),
  removeTable: route(204, (c, cred, { tableId }) => c.removeTable(cred, tableId, 1)),
  removeParty: route(204, (c, cred, { partyId }) => c.deleteParty(cred, partyId)),
  eventDraft: route(200, (c, cred) => c.loadEventDraft(cred.id)),
  saveEventDraft: route(200, (c, cred, { invite }) =>
    c.saveDraft(newId(), invite, { id: cred.id, version: (cred.version ?? 1) + 1 }),
  ),
  listCoHosts: route(200, (c, cred) => c.listCoHosts(cred)),
  listWishes: route(200, (c, cred) => c.loadHostWishes(cred)),
  shareWishes: route(204, (c, cred) => c.setWishesVisible(cred, true)),
  hideWish: route(204, (c, cred, { wishId }) => c.setWishHidden(cred, wishId, true)),
  createCoHostInvite: route(201, (c, cred) => c.createCoHostInvite(cred)),
  revokeCoHostInvite: route(204, (c, cred, { inviteId }) => c.revokeCoHostInvite(cred, inviteId)),
  removeCoHost: route(204, (c, cred, { accountId }) => c.removeCoHost(cred, accountId)),
  end: route(204, (c, cred) => c.endEvent(cred)),
  delete: route(204, (c, cred) => c.deleteEvent(cred)),
};

const withSecret = (raw, secret, cookie = undefined) =>
  createClient((path, init = {}) =>
    raw(path, {
      ...init,
      headers: { ...init.headers, 'x-real-ip': newId(), authorization: `Bearer ${secret}`, ...(cookie && { cookie }) },
    }),
  );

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
  for (const [name, { success, call }] of Object.entries(routes)) {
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
  for (const [name, { success, call }] of Object.entries(routes)) {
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
  for (const [name, { call }] of Object.entries(routes))
    statuses[name] = (await call(holder, event.cred, context)).status;
  assert.deepEqual(statuses, Object.fromEntries(Object.keys(routes).map((name) => [name, 403])));
});
