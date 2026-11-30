// Checks co-host invitations and access through the same API as the tracker.
import assert from 'node:assert/strict';
import test from 'node:test';
import { newId } from '../public/js/rsvp.js';
import { guestListEvent, host, PASSWORD, party, setup, signedIn } from './api-setup.js';

test('a co-host invite grants one account access and lists the invitation in that account', async () => {
  const api = await setup();
  const owner = api.client();
  const event = host();
  await owner.publish(event, party);
  const { browser: coHost } = await signedIn(api);
  const created = await owner.createCoHostInvite(event);
  assert.equal(created.status, 201);
  assert.equal((await coHost.acceptCoHostInvite(event.id, created.data.token)).status, 204);
  assert.equal((await coHost.acceptCoHostInvite(event.id, created.data.token)).status, 404);
  assert.deepEqual(
    (await coHost.loadInvitations()).data.invitations.map(({ id }) => id),
    [event.id],
  );
});

test('ending an invitation closes guest links and keeps replies in the tracker', async () => {
  const { client, raw, cred, guests, parties } = await guestListEvent({ parties: ['Ana'] });
  const owner = client();
  const { personal, view } = parties[0];
  const saved = await guests.savePartyReply(cred.id, personal, { attending: true, partySize: 1 });
  assert.equal(saved.status, 201);
  personal.version = saved.data.version;
  assert.equal((await owner.endEvent(cred)).status, 204);
  assert.equal((await guests.loadEvent(cred.id)).status, 410);
  assert.equal((await guests.loadParty(cred.id, personal)).status, 410);
  assert.equal((await guests.loadPartyView(cred.id, view)).status, 410);
  assert.equal((await guests.withdrawPartyReply(cred.id, personal)).status, 410);
  const tracker = await owner.loadResponses(cred);
  assert.equal(tracker.data.parties[0].reply.attending, true);
  assert.equal(tracker.data.ended, true);
  assert.equal((await owner.deleteEvent(cred)).status, 204);
  assert.equal((await raw('/api/events/' + cred.id)).status, 410);
});

test('an invite expires exactly seven days after creation', async () => {
  const started = Date.parse('2026-03-01T10:00:00Z');
  let time = started;
  const api = await setup(undefined, { now: () => new Date(time) });
  const owner = api.client();
  const event = host();
  await owner.publish(event, party);
  const { browser: coHost } = await signedIn(api);
  const early = await owner.createCoHostInvite(event);
  const late = await owner.createCoHostInvite(event);
  assert.equal(late.data.expiresAt, '2026-03-08T10:00:00.000Z');
  time = started + 7 * 86400000 - 1;
  assert.equal((await coHost.acceptCoHostInvite(event.id, early.data.token)).status, 204);
  time += 1;
  assert.equal((await coHost.acceptCoHostInvite(event.id, late.data.token)).status, 404);
});

test('one invite cannot be accepted by two accounts concurrently', async () => {
  const api = await setup();
  const owner = api.client();
  const event = host();
  await owner.publish(event, party);
  const { browser: first } = await signedIn(api);
  const { browser: second } = await signedIn(api);
  const { data: invite } = await owner.createCoHostInvite(event);
  const results = await Promise.all([
    first.acceptCoHostInvite(event.id, invite.token),
    second.acceptCoHostInvite(event.id, invite.token),
  ]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [204, 404]);
});

test('the owner can revoke a pending link and remove an accepted co-host', async () => {
  const api = await setup();
  const owner = api.client();
  const event = host();
  await owner.publish(event, party);
  const { browser: coHost, email } = await signedIn(api);
  const { data: revoked } = await owner.createCoHostInvite(event);
  assert.equal((await owner.revokeCoHostInvite(event, revoked.id)).status, 204);
  assert.equal((await coHost.acceptCoHostInvite(event.id, revoked.token)).status, 404);
  const { data: valid } = await owner.createCoHostInvite(event);
  assert.equal((await coHost.acceptCoHostInvite(event.id, valid.token)).status, 204);
  const { data } = await owner.listCoHosts(event);
  assert.deepEqual(data.invites, []);
  assert.equal(data.members[0].email, email);
  const draft = newId();
  assert.equal((await coHost.saveDraft(draft, party, { id: event.id, version: 1 })).status, 200);
  assert.equal((await owner.removeCoHost(event, data.members[0].id)).status, 204);
  assert.equal((await coHost.loadDraft(draft)).status, 404);
  assert.equal((await coHost.loadResponses(event)).status, 403);
  assert.deepEqual((await coHost.loadInvitations()).data.invitations, []);
});

test('export lists co-hosted invitations and account deletion removes only the membership', async () => {
  const api = await setup();
  const owner = api.client();
  const event = host();
  await owner.publish(event, party);
  const { browser: coHost } = await signedIn(api);
  const { data: invite } = await owner.createCoHostInvite(event);
  await coHost.acceptCoHostInvite(event.id, invite.token);
  const exported = await coHost.exportAccount();
  assert.deepEqual(
    exported.data.coHostedInvitations.map(({ id }) => id),
    [event.id],
  );
  assert.deepEqual(exported.data.invitations, []);
  assert.equal((await coHost.deleteAccount(PASSWORD)).status, 204);
  assert.deepEqual((await owner.listCoHosts(event)).data.members, []);
  assert.equal((await owner.loadResponses(event)).status, 200);
});
