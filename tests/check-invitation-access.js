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

// Every tracker and management route as the browser calls it, for the credential cred of the invitation from
// guestListEvent with one party.
/** @type {Record<string, (client: any, cred: any, context: any) => Promise<any>>} */
const ROUTES = {
  republish: (c, cred, { invite }) => c.publish({ ...cred, version: 1 }, invite),
  update: (c, cred) => c.saveUpdate(cred, 'The party starts at 19:00'),
  deadline: (c, cred) => c.setDeadline(cred, '2099-01-01'),
  mode: (c, cred) => c.switchMode(cred, 'guestList'),
  tracker: (c, cred) => c.loadResponses(cred),
  attach: (c, cred, { partyId }) => c.attachReply(cred, newId(), partyId),
  addParty: (c, cred) => c.addParty(cred, newId(), { name: 'Familia Dima', defaultSeats: 2 }),
  addParties: (c, cred) => c.addParties(cred, [{ id: newId(), name: 'Familia Pop' }], 2),
  subEvents: (c, cred, { partyId }) => c.setPartySubEvents(cred, [partyId], ['none']),
  link: (c, cred, { partyId }) => c.changePartyLink(cred, partyId, 'regenerate'),
  rename: (c, cred, { partyId }) => c.renameParty(cred, partyId, 'Familia Radu-Pop'),
  seats: (c, cred, { partyId }) => c.setPartySeats(cred, partyId, { partySize: 2 }),
  hostReply: (c, cred, { partyId }) => c.saveHostPartyReply(cred, partyId, { attending: true, partySize: 2 }),
  saveTable: (c, cred, { tableId }) => c.saveTable(cred, tableId, { name: 'Table 1', capacity: 8 }),
  assignTable: (c, cred, { partyId, tableId }) => c.assignParty(cred, partyId, tableId),
  seating: (c, cred) => c.setSeatingPublished(cred, true),
  removeTable: (c, cred, { tableId }) => c.removeTable(cred, tableId, 1),
  removeParty: (c, cred, { partyId }) => c.deleteParty(cred, partyId),
  eventDraft: (c, cred) => c.loadEventDraft(cred.id),
  saveEventDraft: (c, cred, { invite }) => c.saveDraft(newId(), invite, { id: cred.id, version: 1 }),
  listCoHosts: (c, cred) => c.listCoHosts(cred),
  createCoHostInvite: (c, cred) => c.createCoHostInvite(cred),
  revokeCoHostInvite: (c, cred, { inviteId }) => c.revokeCoHostInvite(cred, inviteId),
  removeCoHost: (c, cred, { accountId }) => c.removeCoHost(cred, accountId),
  end: (c, cred) => c.endEvent(cred),
  delete: (c, cred) => c.deleteEvent(cred),
};

const OWNER_ONLY = new Set(['listCoHosts', 'createCoHostInvite', 'revokeCoHostInvite', 'removeCoHost', 'delete']);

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

test('a stranger account is refused on every tracker and management route, and the owner passes each one', async () => {
  const event = await guestListEvent({ parties: ['Familia Radu'] });
  const owner = event.client();
  const api = await setup();
  const { browser: coHost } = await signedIn(api);
  const added = await owner.createCoHostInvite(event.cred);
  assert.equal((await coHost.acceptCoHostInvite(event.cred.id, added.data.token)).status, 204);
  const pending = await owner.createCoHostInvite(event.cred);
  const coHosts = await owner.listCoHosts(event.cred);
  const context = {
    invite: event.invite,
    partyId: event.parties[0].id,
    tableId: newId(),
    inviteId: pending.data.id,
    accountId: coHosts.data.members[0].id,
  };
  const session = { id: event.cred.id, secret: null };
  const stranger = (await signedIn(api)).browser;
  const nobody = event.client(newId());
  const secretOnly = withSecret(event.raw, event.cred.secret);
  const statuses = { stranger: {}, nobody: {}, secretOnly: {}, owner: {} };
  for (const [name, call] of Object.entries(ROUTES)) {
    statuses.stranger[name] = (await call(stranger, session, context)).status;
    statuses.nobody[name] = (await call(nobody, session, context)).status;
    statuses.secretOnly[name] = (await call(secretOnly, session, context)).status;
  }
  for (const [name, call] of Object.entries(ROUTES)) {
    const { status, message } = await call(event.client(), session, context);
    statuses.owner[name] = [401, 403].includes(status) ? `${status} ${message}` : 'passed';
  }
  const all = (value) => Object.fromEntries(Object.keys(ROUTES).map((name) => [name, value]));
  assert.deepEqual(statuses, { stranger: all(403), nobody: all(401), secretOnly: all(401), owner: all('passed') });
  assert.equal((await nobody.loadEvent(event.cred.id)).status, 410);
  assert.equal((await stranger.loadInvitations()).data.invitations.length, 0);
});

test('a co-host passes every tracker and management route except owner-only actions', async () => {
  const event = await guestListEvent({ parties: ['Familia Radu'] });
  const owner = event.client();
  const { browser: coHost } = await signedIn(await setup());
  const invited = await owner.createCoHostInvite(event.cred);
  assert.equal((await coHost.acceptCoHostInvite(event.cred.id, invited.data.token)).status, 204);
  const pending = await owner.createCoHostInvite(event.cred);
  const { data } = await owner.listCoHosts(event.cred);
  const context = {
    invite: event.invite,
    partyId: event.parties[0].id,
    tableId: newId(),
    inviteId: pending.data.id,
    accountId: data.members[0].id,
  };
  const session = { id: event.cred.id, secret: null };
  for (const [name, call] of Object.entries(ROUTES)) {
    const { status, message } = await call(coHost, session, context);
    if (OWNER_ONLY.has(name)) assert.equal(status, 403, name);
    else assert.ok(![401, 403].includes(status), name + ': ' + (message ?? ''));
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
    inviteId: newId(),
    accountId: newId(),
  };
  const stranger = await signedIn(await setup());
  const cookie = [...stranger.browser.jar].map(([name, value]) => `${name}=${value}`).join('; ');
  const holder = withSecret(event.raw, event.cred.secret, cookie);
  const statuses = {};
  for (const [name, call] of Object.entries(ROUTES)) statuses[name] = (await call(holder, event.cred, context)).status;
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
