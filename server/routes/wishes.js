// Wishes routes under /api/events/{id}/wishes:
// GET /            guests; {visible, wishes} includes only shared and unhidden wishes.
// PUT /{wishId}    guests; {name, text, browser} creates a wish on an active invitation; 201, or 204 on replay.
// GET /manage      owner or co-host; {visible, wishes} includes all wishes, even after the invitation ends.
// PATCH /manage    owner or co-host; {visible} shares the tree or makes it private; 204.
// PATCH /{wishId}  owner or co-host; {hidden} hides a wish from guests or restores it; 204.
import { SECRET_PATTERN, WISH_LIMITS } from '../../public/js/rsvp.js';
import { countToday, saltedKey } from '../accounts.js';
import { hostOf, readInvitation, verifyHost } from '../invitations.js';
import { ipOf } from './account.js';
import { hash, json, readBody, Refusal } from './shared.js';

const WISHES_PER_IP_DAY = 20;

export const routes = [
  { pattern: /^\/api\/events\/([^/]+)\/wishes$/, methods: { GET: getWishes } },
  { pattern: /^\/api\/events\/([^/]+)\/wishes\/manage$/, methods: { GET: getHostWishes, PATCH: setVisibility } },
  { pattern: /^\/api\/events\/([^/]+)\/wishes\/([^/]+)$/, methods: { PUT: addWish, PATCH: moderateWish } },
];

async function getWishes({ db, ids: [eventId] }) {
  return db.transaction(async (tx) => {
    await readInvitation(tx, eventId, { lock: 'key share' });
    return json(200, await listWishes(tx, eventId, false));
  });
}

async function getHostWishes({ db, request, ids: [eventId], now }) {
  const host = await hostOf(db, request, now());
  return db.transaction(async (tx) => {
    await verifyHost(tx, eventId, host, { lock: 'key share' });
    return json(200, await listWishes(tx, eventId, true));
  });
}

async function listWishes(tx, eventId, host) {
  const { rows } = await tx.query('select wishes_visible from events where id = $1', [eventId]);
  const visible = rows[0].wishes_visible;
  const wishes =
    host || visible
      ? (
          await tx.query(
            `select id, name, text, hidden, created_at as "createdAt" from wishes
             where event_id = $1 and ($2 or not hidden) order by created_at desc, id`,
            [eventId, host],
          )
        ).rows
      : [];
  return { visible, wishes };
}

async function addWish({ db, request, ids: [eventId, id], now }) {
  const body = await readBody(request);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!name || name.length > WISH_LIMITS.name || !text || text.length > WISH_LIMITS.text || /\0/.test(name + text)) {
    throw new Refusal(400, 'wishInvalid');
  }
  if (typeof body.browser !== 'string' || !SECRET_PATTERN.test(body.browser)) throw new Refusal(400, 'body');
  const browserHash = hash(`${eventId}:${body.browser}`);
  const time = now();
  return db.transaction(async (tx) => {
    await readInvitation(tx, eventId, { lock: 'update' });
    const [existing] = (
      await tx.query('select browser_hash, name, text from wishes where event_id = $1 and id = $2', [eventId, id])
    ).rows;
    if (existing) {
      if (existing.browser_hash === browserHash && existing.name === name && existing.text === text) {
        return json(204, null);
      }
      throw new Refusal(409, 'wishChanged');
    }
    const { rows } = await tx.query('select count(*) as count from wishes where event_id = $1 and browser_hash = $2', [
      eventId,
      browserHash,
    ]);
    if (Number(rows[0].count) >= WISH_LIMITS.perBrowser) throw new Refusal(429, 'wishBrowserLimit');
    const key = await saltedKey(tx, time, `wish:${ipOf(request)}`);
    if ((await countToday(tx, time, key)) > WISHES_PER_IP_DAY) throw new Refusal(429, 'wishIpLimit');
    await tx.query(
      'insert into wishes (event_id, id, browser_hash, name, text, created_at) values ($1, $2, $3, $4, $5, $6)',
      [eventId, id, browserHash, name, text, time.toISOString()],
    );
    return json(201, null);
  });
}

async function setVisibility({ db, request, ids: [eventId], now }) {
  const host = await hostOf(db, request, now());
  const { visible } = await readBody(request);
  if (typeof visible !== 'boolean') throw new Refusal(400, 'body');
  return db.transaction(async (tx) => {
    await verifyHost(tx, eventId, host);
    await tx.query('update events set wishes_visible = $2 where id = $1', [eventId, visible]);
    return json(204, null);
  });
}

async function moderateWish({ db, request, ids: [eventId, id], now }) {
  const host = await hostOf(db, request, now());
  const { hidden } = await readBody(request);
  if (typeof hidden !== 'boolean') throw new Refusal(400, 'body');
  return db.transaction(async (tx) => {
    await verifyHost(tx, eventId, host);
    const { rows } = await tx.query('update wishes set hidden = $3 where event_id = $1 and id = $2 returning id', [
      eventId,
      id,
      hidden,
    ]);
    if (!rows.length) throw new Refusal(404, 'wishMissing');
    return json(204, null);
  });
}
