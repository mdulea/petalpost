// Wishes through the guest and tracker API, without a guest account or reply.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newId, newSecret } from '../public/js/rsvp.js';
import { host, party, publishedEvent, setup } from './api-setup.js';

const wish = { name: 'Ana', text: 'Have a lovely day!' };

test('A guest can leave a wish while the tree is private', async () => {
  const { cred, raw, hostCookie } = await publishedEvent();
  const path = `/api/events/${cred.id}/wishes`;
  const id = newId();
  const response = await raw(`${path}/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ ...wish, browser: newSecret() }),
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await (await raw(path)).json(), { visible: false, wishes: [] });
  const tracker = await (await raw(`${path}/manage`, { headers: { cookie: hostCookie } })).json();
  assert.equal(tracker.visible, false);
  assert.deepEqual(
    tracker.wishes.map(({ id, name, text, hidden }) => ({ id, name, text, hidden })),
    [{ id, ...wish, hidden: false }],
  );
});

test('A browser can post three wishes per invitation, even if it changes IP address', async () => {
  const { cred, raw } = await publishedEvent();
  const browser = newSecret();
  const post = (id, ip) =>
    raw(`/api/events/${cred.id}/wishes/${id}`, {
      method: 'PUT',
      headers: { 'x-real-ip': ip },
      body: JSON.stringify({ ...wish, browser }),
    });
  const first = newId();
  assert.equal((await post(first, '192.0.2.10')).status, 201);
  assert.equal((await post(first, '192.0.2.10')).status, 204);
  assert.equal((await post(newId(), '192.0.2.10')).status, 201);
  assert.equal((await post(newId(), '192.0.2.11')).status, 201);
  assert.equal((await post(newId(), '192.0.2.11')).status, 429);
});

test('Guests see only unhidden wishes while the owner shares the tree', async () => {
  const { cred, raw, hostCookie } = await publishedEvent();
  const path = `/api/events/${cred.id}/wishes`;
  const browser = newSecret();
  const ids = [newId(), newId()];
  for (const id of ids) {
    assert.equal(
      (await raw(`${path}/${id}`, { method: 'PUT', body: JSON.stringify({ ...wish, browser }) })).status,
      201,
    );
  }
  const change = (route, body) =>
    raw(`${path}/${route}`, { method: 'PATCH', headers: { cookie: hostCookie }, body: JSON.stringify(body) });
  assert.equal((await change('manage', { visible: true })).status, 204);
  assert.equal((await change(ids[1], { hidden: true })).status, 204);
  assert.deepEqual(
    (await (await raw(path)).json()).wishes.map(({ id }) => id),
    [ids[0]],
  );
  assert.equal((await change('manage', { visible: false })).status, 204);
  assert.deepEqual(await (await raw(path)).json(), { visible: false, wishes: [] });
});

test('The owner exports wishes until invitation retention deletes them', async () => {
  let time = new Date();
  const { client, raw } = await setup(undefined, { now: () => time });
  const owner = client();
  const cred = host();
  // The event is today, so 120 days later its 90 days of retention are over whatever the template's sample date is.
  const invitation = { ...party, d: { ...party.d, date: time.toISOString().slice(0, 10) } };
  assert.equal((await owner.publish(cred, invitation)).status, 201);
  const id = newId();
  const path = `/api/events/${cred.id}/wishes`;
  assert.equal(
    (await raw(`${path}/${id}`, { method: 'PUT', body: JSON.stringify({ ...wish, browser: newSecret() }) })).status,
    201,
  );
  const owned = async () => (await owner.exportAccount()).data.invitations;
  assert.deepEqual((await owned())[0].wishes, [{ id, ...wish, hidden: false, createdAt: time.toISOString() }]);
  time = new Date(time.getTime() + 120 * 24 * 60 * 60 * 1000);
  assert.equal((await raw('/api/retention')).status, 200);
  assert.deepEqual(await owned(), []);
  assert.equal((await raw(path)).status, 404);
});

test('Wish posting limits each IP address to twenty wishes per day', async () => {
  const { cred, raw } = await publishedEvent();
  const leave = (ip) =>
    raw(`/api/events/${cred.id}/wishes/${newId()}`, {
      method: 'PUT',
      headers: { 'x-real-ip': ip },
      body: JSON.stringify({ ...wish, browser: newSecret() }),
    });
  for (let i = 0; i < 20; i++) assert.equal((await leave('192.0.2.20')).status, 201);
  assert.equal((await leave('192.0.2.20')).status, 429);
  assert.equal((await leave('192.0.2.21')).status, 201);
});

test('A wish can have 280 characters', async () => {
  const { cred, guests } = await publishedEvent();
  const browser = newSecret();
  assert.equal((await guests.leaveWish(cred.id, newId(), { ...wish, text: 'a'.repeat(281), browser })).status, 400);
  assert.equal((await guests.leaveWish(cred.id, newId(), { ...wish, text: 'a'.repeat(280), browser })).status, 201);
});
