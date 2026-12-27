import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newId, partyLinkSecret, viewLinkSecret } from '../public/js/rsvp.js';
import { invalidTableFields, makeTable, TABLE_LIMITS, tableSeats } from '../public/js/seating.js';
import { host, party, setup } from './api-setup.js';

test('makeTable accepts trimmed names within code-point limits and integer capacities, and rejects invalid tables', () => {
  assert.deepEqual(makeTable({ name: '  Window 1  ', capacity: 6 }), { name: 'Window 1', capacity: 6 });
  assert.deepEqual(makeTable({ name: '🎉'.repeat(TABLE_LIMITS.name), capacity: TABLE_LIMITS.capacity }), {
    name: '🎉'.repeat(TABLE_LIMITS.name),
    capacity: TABLE_LIMITS.capacity,
  });
  for (const bad of [
    null,
    { name: '   ', capacity: 4 },
    { name: '🎉'.repeat(TABLE_LIMITS.name + 1), capacity: 4 },
    { name: 'Table\n1', capacity: 4 },
    { name: 'Table\t1', capacity: 4 },
    { name: 7, capacity: 4 },
    { name: 'Window', capacity: 0 },
    { name: 'Window', capacity: -1 },
    { name: 'Window', capacity: 2.5 },
    { name: 'Window', capacity: '4' },
    { name: 'Window', capacity: TABLE_LIMITS.capacity + 1 },
  ]) {
    assert.equal(makeTable(bad), null);
  }
});

test('an invalid table names each field to correct, in form order', () => {
  assert.deepEqual(invalidTableFields({ name: '7', capacity: 8 }), []);
  assert.deepEqual(invalidTableFields({ name: ' ', capacity: 8 }), ['name']);
  assert.deepEqual(invalidTableFields({ name: '7', capacity: Number.NaN }), ['capacity']);
  assert.deepEqual(invalidTableFields({ name: '', capacity: 0 }), ['name', 'capacity']);
});

test('table seats count accepting replies and show how many seats are free or over capacity', () => {
  const parties = [
    { tableId: 'a', reply: { attending: true, partySize: 3 } },
    { tableId: 'a', reply: { attending: true, partySize: 2 } },
    { tableId: 'a', reply: { attending: false, partySize: 0 } },
    { tableId: 'a', reply: null },
    { tableId: 'b', reply: { attending: true, partySize: 1 } },
    { tableId: null, reply: { attending: true, partySize: 8 } },
  ];
  assert.deepEqual(
    tableSeats(
      [
        { id: 'a', capacity: 4 },
        { id: 'b', capacity: 3 },
      ],
      parties,
    ),
    [
      { id: 'a', capacity: 4, filled: 5, free: 0, over: 1 },
      { id: 'b', capacity: 3, filled: 1, free: 2, over: 0 },
    ],
  );
});

test('the tracker reads the seating plan as parties reply, the host resizes a table, and the table is removed', async () => {
  const { client, raw, hostCookie } = await setup();
  const tracker = client();
  const cred = host();
  const other = host();
  for (const invitation of [cred, other]) {
    await tracker.publish(invitation, { ...party, d: { ...party.d, mode: 'guestList' } });
  }
  const tableId = newId();
  const partyId = newId();
  const otherPartyId = newId();
  const table = (invitation) => `/api/events/${invitation.id}/tables/${tableId}`;
  const assignment = (invitation, id = partyId) => `/api/events/${invitation.id}/parties/${id}/table`;
  const request = (invitation, path, method, body) =>
    raw(path, { method, headers: { cookie: hostCookie }, body: JSON.stringify(body) });
  const read = async () => (await tracker.loadResponses(cred)).data;

  assert.equal((await request(cred, table(cred), 'PUT', { name: '  7  ', capacity: 2 })).status, 201);
  assert.equal((await request(cred, table(cred), 'PUT', { name: '7', capacity: 2 })).status, 200);
  assert.deepEqual((await read()).tables, [
    { id: tableId, name: '7', capacity: 2, version: 1, filled: 0, free: 2, over: 0 },
  ]);
  await tracker.addParty(cred, partyId, { name: 'Familia Radu', defaultSeats: 4 });
  await tracker.addParty(other, otherPartyId, { name: 'Sam', defaultSeats: 2 });
  assert.equal((await request(other, table(other), 'DELETE', { version: 1 })).status, 404);
  assert.equal((await request(other, assignment(other, otherPartyId), 'PATCH', { tableId })).status, 404);
  assert.equal((await request(cred, assignment(cred, otherPartyId), 'PATCH', { tableId })).status, 404);
  assert.equal((await request(cred, assignment(cred), 'PATCH', { tableId })).status, 204);
  const personal = { id: partyId, secret: await partyLinkSecret(cred.secret, partyId, 'personal') };
  assert.equal((await tracker.savePartyReply(cred.id, personal, { attending: true, partySize: 3 })).status, 201);
  assert.equal((await read()).tables[0].over, 1);
  assert.equal((await request(cred, table(cred), 'PUT', { name: 'Window', capacity: 0, version: 1 })).status, 400);
  assert.equal((await request(cred, table(cred), 'PUT', { name: 'Window', capacity: 4, version: 1 })).status, 200);
  assert.equal((await request(cred, table(cred), 'DELETE', { version: 1 })).status, 409);
  const resized = await read();
  assert.deepEqual(resized.tables, [
    { id: tableId, name: 'Window', capacity: 4, version: 2, filled: 3, free: 1, over: 0 },
  ]);
  assert.equal(resized.parties[0].tableId, tableId);
  assert.equal((await request(cred, table(cred), 'DELETE', { version: 2 })).status, 204);
  const removed = await read();
  assert.deepEqual(removed.tables, []);
  assert.equal(removed.parties[0].tableId, null);
  assert.equal(removed.parties[0].reply.partySize, 3);
});

test('a published plan shows each party its table on the personal link only, and unpublishing hides it', async () => {
  const { client, raw, hostCookie } = await setup();
  const tracker = client();
  const guest = client(newId());
  const cred = host();
  const open = host();
  const created = await tracker.publish(cred, { ...party, d: { ...party.d, mode: 'guestList' } });
  await tracker.publish(open, party);
  const tableId = newId();
  const seated = newId();
  const unseated = newId();
  const auth = { cookie: hostCookie };
  await raw(`/api/events/${cred.id}/tables/${tableId}`, {
    method: 'PUT',
    headers: auth,
    body: JSON.stringify({ name: 'Window', capacity: 4 }),
  });
  await tracker.addParty(cred, seated, { name: 'Familia Radu', defaultSeats: 2 });
  await tracker.addParty(cred, unseated, { name: 'Sam', defaultSeats: 1 });
  await tracker.assignParty(cred, seated, tableId);
  const personal = async (id) => ({ id, secret: await partyLinkSecret(cred.secret, id, 'personal') });
  const tableOf = async (id) => (await guest.loadParty(cred.id, await personal(id))).data.table;
  const view = async (id) => {
    const link = await personal(id);
    return (await guest.loadPartyView(cred.id, { id, secret: await viewLinkSecret(link.secret, id) })).data;
  };

  assert.equal(await tableOf(seated), null);
  assert.equal((await tracker.loadResponses(cred)).data.d.seatingPublished, undefined);
  assert.equal((await tracker.setSeatingPublished(cred, 'yes')).status, 400);
  assert.equal((await tracker.setSeatingPublished(open, true)).status, 403);
  assert.equal((await guest.setSeatingPublished({ ...cred, secret: open.secret }, true)).status, 401);
  const published = await tracker.setSeatingPublished(cred, true);
  assert.deepEqual([published.status, published.data], [200, { published: true }]);
  assert.equal(await tableOf(seated), 'Window');
  assert.equal(await tableOf(unseated), null);
  assert.equal((await tracker.loadResponses(cred)).data.d.seatingPublished, true);
  const viewed = await view(seated);
  assert.equal(viewed.name, 'Familia Radu');
  assert.equal(Object.hasOwn(viewed, 'table'), false);
  assert.equal(Object.hasOwn((await guest.loadEvent(cred.id)).data, 'table'), false);

  const republished = await tracker.publish(
    { ...cred, version: created.data.version },
    {
      ...party,
      d: { ...party.d, title: 'Daria' },
    },
  );
  assert.equal(republished.status, 200);
  assert.equal(await tableOf(seated), 'Window');

  assert.deepEqual((await tracker.setSeatingPublished(cred, false)).data, { published: false });
  assert.equal(await tableOf(seated), null);
  assert.equal((await tracker.loadResponses(cred)).data.d.seatingPublished, undefined);
});
