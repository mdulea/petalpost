import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newId, partyLinkSecret } from '../public/js/rsvp.js';
import { guestListEvent, host, party } from './api-setup.js';

const CLOSED_MESSAGE = {
  en: 'Replies are closed because the RSVP deadline has passed.',
  ro: 'Confirmările sunt închise deoarece termenul de confirmare a trecut.',
};

async function guestListSetup(clock, lang = 'en') {
  const {
    client,
    raw,
    cred,
    tracker,
    guests: guest,
    parties,
  } = await guestListEvent({
    options: { now: () => clock.current },
    lang,
    parties: ['Familia Radu'],
  });
  const [{ id: partyId, personal }] = parties;
  return { client, raw, cred, tracker, guest, partyId, personal };
}

test('the host can set, change and clear the deadline, and editor updates preserve it', async () => {
  const clock = { current: new Date('2026-06-10T12:00:00Z') };
  const { cred, tracker } = await guestListSetup(clock);

  const set = await tracker.setDeadline(cred, '2026-06-15');
  assert.deepEqual([set.status, set.data], [200, { deadline: '2026-06-15' }]);
  assert.equal((await tracker.loadResponses(cred)).data.d.deadline, '2026-06-15');

  const updated = await tracker.publish(cred, { ...party, d: { ...party.d, mode: 'guestList', title: 'Updated' } });
  assert.equal(updated.status, 200);
  cred.version = updated.data.version;
  assert.equal((await tracker.loadResponses(cred)).data.d.deadline, '2026-06-15');

  const changed = await tracker.setDeadline(cred, '2026-07-01');
  assert.deepEqual([changed.status, changed.data], [200, { deadline: '2026-07-01' }]);

  const cleared = await tracker.setDeadline(cred, null);
  assert.deepEqual([cleared.status, cleared.data], [200, { deadline: null }]);
  assert.equal((await tracker.loadResponses(cred)).data.d.deadline, undefined);
});

test('invalid deadlines are refused, and an open-mode invitation takes one', async () => {
  const clock = { current: new Date('2026-06-10T12:00:00Z') };
  const { cred, tracker } = await guestListSetup(clock);

  for (const bad of ['2026-02-30', 'not-a-date', 12345]) {
    assert.equal((await tracker.setDeadline(cred, bad)).status, 400);
  }

  const openCred = host();
  assert.equal((await tracker.publish(openCred, party)).status, 201);
  assert.equal((await tracker.setDeadline(openCred, '2026-06-15')).status, 200);
});

for (const [lang, midnight] of [
  ['en', '2026-06-15T21:00:00Z'],
  ['ro', '2026-01-15T22:00:00Z'],
]) {
  test(`in ${lang}, guest replies work before the Europe/Bucharest deadline, are refused after, and host edits still work`, async () => {
    const clock = { current: new Date(Date.parse(midnight) - 1) };
    const { cred, tracker, guest, partyId, personal } = await guestListSetup(clock, lang);

    const secondId = newId();
    assert.equal((await tracker.addParty(cred, secondId, { name: 'Familia Dima', defaultSeats: 2 })).status, 201);
    const second = { id: secondId, secret: await partyLinkSecret(cred.secret, secondId, 'personal') };

    assert.equal((await tracker.setDeadline(cred, midnight.slice(0, 10))).status, 200);

    const before = await guest.loadParty(cred.id, personal);
    assert.equal(before.status, 200);
    assert.equal(before.data.deadlineClosed, false);
    const saved = await guest.savePartyReply(cred.id, personal, { attending: true, partySize: 2, note: 'Fără nuci' });
    assert.equal(saved.status, 201);
    personal.version = saved.data.version;
    assert.equal((await guest.withdrawPartyReply(cred.id, personal)).status, 204);
    personal.version = undefined;
    const restored = await guest.savePartyReply(cred.id, personal, { attending: true, partySize: 2, note: '' });
    assert.equal(restored.status, 201);
    personal.version = restored.data.version;
    const edited = await guest.savePartyReply(cred.id, personal, { attending: true, partySize: 3, note: 'Cu desert' });
    assert.equal(edited.status, 200);
    personal.version = edited.data.version;

    clock.current = new Date(midnight);
    const after = await guest.loadParty(cred.id, personal);
    assert.equal(after.status, 200);
    assert.equal(after.data.deadlineClosed, true);
    assert.deepEqual(after.data.reply, { attending: true, partySize: 3, note: 'Cu desert', version: personal.version });

    const refusedNew = await guest.savePartyReply(cred.id, second, { attending: true, partySize: 1, note: '' });
    const refusedEdit = await guest.savePartyReply(cred.id, personal, { attending: false, partySize: 0, note: '' });
    const refusedWithdraw = await guest.withdrawPartyReply(cred.id, personal);
    for (const res of [refusedNew, refusedEdit, refusedWithdraw]) {
      assert.equal(res.status, 403);
      assert.equal(res.message, CLOSED_MESSAGE[lang]);
    }

    assert.equal((await guest.loadParty(cred.id, second)).data.reply, null);
    assert.equal((await guest.loadParty(cred.id, personal)).data.reply.partySize, 3);

    assert.equal(
      (
        await guest.saveHostPartyReply({ id: cred.id, secret: personal.secret }, partyId, {
          attending: false,
          partySize: 0,
          note: '',
          version: personal.version,
        })
      ).status,
      401,
    );

    const hostEdit = await tracker.saveHostPartyReply(cred, partyId, {
      attending: true,
      partySize: 4,
      note: 'Updated by phone',
      version: personal.version,
    });
    assert.equal(hostEdit.status, 200);

    assert.equal(
      (
        await tracker.saveHostPartyReply(cred, partyId, {
          attending: false,
          partySize: 0,
          note: '',
          version: personal.version,
        })
      ).status,
      409,
    );
    const hostCreate = await tracker.saveHostPartyReply(cred, secondId, {
      attending: false,
      partySize: 0,
      note: 'Called host',
    });
    assert.equal(hostCreate.status, 201);

    const readAfterHostEdit = await guest.loadParty(cred.id, personal);
    assert.deepEqual(readAfterHostEdit.data.reply, {
      attending: true,
      partySize: 4,
      note: 'Updated by phone',
      version: hostEdit.data.version,
    });

    assert.equal((await tracker.setDeadline(cred, null)).status, 200);
    personal.version = hostEdit.data.version;
    assert.equal((await guest.loadParty(cred.id, personal)).data.deadlineClosed, false);
    assert.equal((await guest.withdrawPartyReply(cred.id, personal)).status, 204);
    assert.equal((await guest.loadParty(cred.id, personal)).data.reply, null);
  });
}

test('the deadline check follows winter time (EET, UTC+2) in Europe/Bucharest', async () => {
  const clock = { current: new Date('2026-01-15T21:59:59Z') };
  const { cred, tracker, guest, personal } = await guestListSetup(clock);
  assert.equal((await tracker.setDeadline(cred, '2026-01-15')).status, 200);
  assert.equal((await guest.loadParty(cred.id, personal)).data.deadlineClosed, false);
  clock.current = new Date('2026-01-15T22:00:00Z');
  assert.equal((await guest.loadParty(cred.id, personal)).data.deadlineClosed, true);
  assert.equal(
    (await guest.savePartyReply(cred.id, personal, { attending: true, partySize: 1, note: '' })).status,
    403,
  );
});

for (const midnight of ['2026-06-15T21:00:00Z', '2026-01-15T22:00:00Z']) {
  test(`open reply links stop accepting all writes at Bucharest midnight (${midnight})`, async () => {
    const clock = { current: new Date(Date.parse(midnight) - 1) };
    const { tracker, guest } = await guestListSetup(clock);
    const cred = host();
    cred.version = (await tracker.publish(cred, party)).data.version;
    await tracker.setDeadline(cred, midnight.slice(0, 10));
    const edit = host();
    const answer = { name: 'Ana', attending: true, partySize: 1, note: '' };
    const save = (link, size = 1) => guest.saveReply(cred.id, link, { ...answer, partySize: size });
    const withdraw = () => guest.withdrawReply(cred.id, edit);
    assert.equal((await save(edit)).status, 201);
    edit.version = 1;
    assert.equal((await withdraw()).status, 204);
    edit.version = null;
    assert.equal((await save(edit)).status, 201);
    edit.version = 1;
    assert.equal((await save(edit, 2)).status, 200);
    edit.version = 2;
    const saved = (await guest.loadReply(cred.id, edit)).data;
    async function refused() {
      const other = host();
      for (const result of [await withdraw(), await save(edit), await save(other)]) assert.equal(result.status, 403);
      assert.deepEqual((await guest.loadReply(cred.id, edit)).data, saved);
      assert.equal((await guest.loadReply(cred.id, other)).status, 404);
    }
    clock.current = new Date(midnight);
    await refused();
    assert.equal((await tracker.setDeadline(cred, null)).status, 200);
    assert.equal((await save(edit, 2)).status, 200);
    edit.version = 3;
    saved.version = 3;
    assert.equal((await tracker.publish(cred, { ...party, d: { ...party.d, collect: false } })).status, 200);
    await refused();
  });
}

test('disabled personal replies stay readable and unchanged', async () => {
  const {
    tracker,
    guests,
    cred,
    invite,
    parties: [{ personal }, other],
  } = await guestListEvent({ parties: ['Ana', 'Ioana'] });
  const reply = { attending: true, partySize: 1, note: '' };
  personal.version = (await guests.savePartyReply(cred.id, personal, reply)).data.version;
  assert.equal((await tracker.publish(cred, { ...invite, d: { ...invite.d, collect: false } })).status, 200);
  assert.equal((await guests.savePartyReply(cred.id, other.personal, reply)).status, 403);
  assert.equal((await guests.savePartyReply(cred.id, personal, { ...reply, partySize: 2 })).status, 403);
  assert.equal((await guests.withdrawPartyReply(cred.id, personal)).status, 403);
  assert.deepEqual((await guests.loadParty(cred.id, personal)).data.reply, { ...reply, version: personal.version });
});
