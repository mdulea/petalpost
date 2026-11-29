// Fails when publishing stops needing a confirmed account, or the one host access check of the tracker and invitation
// management routes lets in a stranger or keeps out the owner. Checks: a signed-out publish gets 401 and stores
// nothing; an unconfirmed account gets 403 with verify, and publishes once it confirms; the owner's session, in a
// browser without the management secret, lists the invitation under My invitations, opens its tracker with each
// party's personal secret, which still opens the party's personal link, and passes the access check of every tracker
// and management route; a stranger account gets 403 on every one of those routes, a request without a credential gets
// 401, and another account's My invitations leaves the invitation out.
// Each test uses fresh accounts and ids in the shared migrated in-memory PGlite database of tests/api-setup.js.
// Run: pnpm exec node --test tests/check-invitation-access.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newId } from '../public/js/rsvp.js';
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
  passkeyChallenge: (c, cred) => c.passkeyChallenge(cred),
  savePasskey: (c, cred) => c.savePasskey(cred, {}),
  passkeys: (c, cred) => c.listPasskeys(cred),
  removePasskey: (c, cred) => c.removePasskey(cred, 'AAAA'),
  removeParty: (c, cred, { partyId }) => c.deleteParty(cred, partyId),
  delete: (c, cred) => c.deleteEvent(cred),
};

test('a stranger account is refused on every tracker and management route, and the owner passes each one', async () => {
  const event = await guestListEvent({ parties: ['Familia Radu'] });
  const context = { invite: event.invite, partyId: event.parties[0].id, tableId: newId() };
  const session = { id: event.cred.id, secret: null };
  const stranger = (await signedIn(await setup())).browser;
  const nobody = event.client(newId());
  const statuses = { stranger: {}, nobody: {}, owner: {} };
  for (const [name, call] of Object.entries(ROUTES)) {
    statuses.stranger[name] = (await call(stranger, session, context)).status;
    statuses.nobody[name] = (await call(nobody, session, context)).status;
  }
  for (const [name, call] of Object.entries(ROUTES)) {
    const { status, message } = await call(event.client(), session, context);
    statuses.owner[name] = [401, 403].includes(status) ? `${status} ${message}` : 'passed';
  }
  const all = (value) => Object.fromEntries(Object.keys(ROUTES).map((name) => [name, value]));
  assert.deepEqual(statuses, { stranger: all(403), nobody: all(401), owner: all('passed') });
  assert.equal((await nobody.loadEvent(event.cred.id)).status, 404);
  assert.equal((await stranger.loadInvitations()).data.invitations.length, 0);
});
