// Deep published-invitation lifecycle module: lookup, ended-invitation resolution, the one host access check of every
// tracker and invitation-management route (without exposing secret_hash or link_key), editor republish merging,
// tracker settings updates, and public/host payload projection.
//
// A host is the signed-in account {id, email, verified} of a request from hostOf. The management secret of an
// invitation from before accounts is no host credential. Only claimInvitation takes it, once, to give the invitation an
// owner.
import { isValidDate } from '../public/js/countdown.js';
import { normalizeLang } from '../public/js/i18n.js';
import { modeOf } from '../public/js/invite.js';
import { isSeatingPublished } from '../public/js/seating.js';
import { countToday, signedInAccount } from './accounts.js';
import { addCount, bearer, hash, matches, Refusal } from './routes/shared.js';

export const DAILY_EVENTS = 20;

// True when a host ended the invitation or retention deleted it after the event.
export async function isEnded(db, id) {
  return (await db.query('select 1 from ended_events where id = $1', [id])).rows.length > 0;
}

// The Refusal for an invitation id without a row: 410 eventEnded after retention, else 404 eventMissing.
async function absent(db, id) {
  const ended = await isEnded(db, id);
  return new Refusal(ended ? 410 : 404, ended ? 'eventEnded' : 'eventMissing');
}

// Resolves a published invitation for HTML/public rendering without throwing: status is 200, 410 (ended) or 404.
export async function findInvitation(db, id) {
  const event = (await db.query('select t, d, version, ended_at from events where id = $1', [id])).rows[0];
  if (event) return event.ended_at ? { status: 410, event: null } : { status: 200, event };
  return { status: (await isEnded(db, id)) ? 410 : 404, event: null };
}

// Reads a published invitation row (optionally locked) or throws 410 eventEnded / 404 eventMissing.
/**
 * @param {any} db
 * @param {string} id
 * @param {{ lock?: 'update' | 'key share' | false }} [options]
 */
export async function readInvitation(db, id, options = {}) {
  const { lock = false } = options;
  const event = (
    await db.query(`select t, d, version, ended_at from events where id = $1${lock ? ` for ${lock}` : ''}`, [id])
  ).rows[0];
  if (!event) throw await absent(db, id);
  if (event.ended_at) throw new Refusal(410, 'eventEnded');
  return event;
}

// The signed-in account of the request, or a 401 Refusal without a session.
/**
 * @param {any} db
 * @param {Request} request
 * @param {Date} now
 * @returns {Promise<{ id: string, email: string, verified: boolean }>}
 */
export async function hostOf(db, request, now) {
  const account = await signedInAccount(db, request, now);
  if (!account) throw new Refusal(401, 'signedOut');
  return account;
}

// Checks the owner or a co-host. Owner-only actions use the same check with ownerOnly set. The invitation row
// locks before the membership lookup so a write waiting behind removal sees the updated membership.
/**
 * @param {any} tx
 * @param {string} id
 * @param {{ id: string }} host
 * @param {{ lock?: 'update' | 'key share' | false, ownerOnly?: boolean }} [options]
 */
export async function verifyHost(tx, id, host, options = {}) {
  const { lock = 'update', ownerOnly = false } = options;
  const row = (
    await tx.query(
      `select owner_id, link_key, version, t, d, ended_at from events where id = $1${lock ? ` for ${lock}` : ''}`,
      [id],
    )
  ).rows[0];
  if (!row) throw await absent(tx, id);
  const isOwner = host.id === row.owner_id;
  if (!isOwner) {
    if (ownerOnly) throw new Refusal(403, 'eventForbidden');
    const member = await tx.query('select 1 from co_hosts where event_id = $1 and account_id = $2', [id, host.id]);
    if (!member.rows.length) throw new Refusal(403, 'eventForbidden');
  }
  return { id, version: row.version, t: row.t, d: row.d, linkKey: row.link_key, isOwner, ended: Boolean(row.ended_at) };
}

// Lists published invitations the account owns or co-hosts, newest first.
export async function listAccountInvitations(db, id) {
  const { rows } = await db.query(
    `select e.id, e.t, e.d, e.owner_id = $1 as is_owner from events e
     where e.owner_id = $1 or e.id in (select event_id from co_hosts where account_id = $1)
     order by e.created_at desc, e.id`,
    [id],
  );
  return rows;
}

// Gives an invitation from before accounts, which has no owner, to the confirmed account host when the request's
// Bearer secret is its management secret. The secret becomes the link key, so the party links stay the same. The
// claim works once: an invitation with an owner refuses every management secret of another account with 403
// claimOwned, and a claim again by its owner with the same secret changes nothing, so a lost answer can be retried.
/**
 * @param {any} db
 * @param {string} id
 * @param {{ id: string, verified: boolean }} host
 * @param {Request} request
 */
export function claimInvitation(db, id, host, request) {
  const secret = bearer(request);
  if (!host.verified) throw new Refusal(403, 'verifyClaim', { verify: true });
  return db.transaction(async (tx) => {
    const row = (await tx.query('select owner_id, secret_hash from events where id = $1 for update', [id])).rows[0];
    if (!row) throw await absent(tx, id);
    if (row.owner_id !== null && row.owner_id !== host.id) throw new Refusal(403, 'claimOwned');
    if (!matches(secret, row.secret_hash)) throw new Refusal(403, 'eventForbidden');
    if (row.owner_id === host.id) return;
    await tx.query('update events set owner_id = $2, link_key = $3, updated_at = now() where id = $1', [
      id,
      host.id,
      secret,
    ]);
  });
}

// Keeps the tracker update outside the editor's invitation fields and includes it only on authorized reads.
export function projectInvitation(event, { includeUpdate = false } = {}) {
  const { updateNotice, ...d } = event.d;
  return { t: event.t, d, ...(includeUpdate && updateNotice ? { updateNotice } : {}) };
}

// Merges an editor republish payload with all tracker-managed settings on storedD in one place so editing an
// invitation never erases mode, RSVP deadline, update notice, or published seating state.
export function mergeRepublish(storedD, nextD) {
  return {
    ...nextD,
    mode: modeOf(storedD),
    ...(isValidDate(storedD?.deadline) ? { deadline: storedD.deadline } : {}),
    ...(storedD?.updateNotice ? { updateNotice: storedD.updateNotice } : {}),
    ...(isSeatingPublished(storedD) ? { seatingPublished: true } : {}),
  };
}

// Single interface for tracker-managed settings updates on a locked invitation row:
// - {updateNotice: string | null} keeps version
// - {deadline: string | null} keeps version
// - {seatingPublished: boolean} keeps version
// - {mode: 'open' | 'guestList'} bumps version when the mode changes
export async function updateSettings(tx, id, event, patch) {
  const next = { ...event.d };
  let bumpVersion = false;

  if (Object.hasOwn(patch, 'updateNotice')) {
    if (modeOf(event.d) !== 'guestList') throw new Refusal(403, 'updateMode');
    if (patch.updateNotice) next.updateNotice = patch.updateNotice;
    else delete next.updateNotice;
  }
  if (Object.hasOwn(patch, 'deadline')) {
    if (modeOf(event.d) !== 'guestList') throw new Refusal(403, 'deadlineMode');
    if (patch.deadline) next.deadline = patch.deadline;
    else delete next.deadline;
  }
  if (Object.hasOwn(patch, 'seatingPublished')) {
    if (modeOf(event.d) !== 'guestList') throw new Refusal(403, 'tableMode');
    if (patch.seatingPublished) next.seatingPublished = true;
    else delete next.seatingPublished;
  }
  if (Object.hasOwn(patch, 'mode')) {
    const current = modeOf(event.d);
    if (current === patch.mode) return { mode: patch.mode, version: event.version };
    if (patch.mode === 'guestList' && !event.d.date) throw new Refusal(400, 'guestListDate');
    if (patch.mode === 'open') {
      const hasParty = (await tx.query('select 1 from parties where event_id = $1 limit 1', [id])).rows.length > 0;
      if (hasParty) throw new Refusal(409, 'modeHasParties');
    }
    next.mode = patch.mode;
    bumpVersion = true;
  }

  await tx.query(
    `update events set d = $2::text::jsonb${bumpVersion ? ', version = version + 1' : ''}, updated_at = now() where id = $1`,
    [id, JSON.stringify(next)],
  );
  return {
    ...(Object.hasOwn(patch, 'mode') ? { mode: patch.mode, version: event.version + (bumpVersion ? 1 : 0) } : {}),
    ...(Object.hasOwn(patch, 'deadline') ? { deadline: patch.deadline } : {}),
    ...(Object.hasOwn(patch, 'seatingPublished') ? { published: patch.seatingPublished } : {}),
  };
}

// Creates, replays, or republishes an invitation. Only a signed-in host whose email address is confirmed creates one,
// at most dailyEvents a UTC day, with linkKey, the Bearer secret that the browser generated. Their account owns it.
// A create or republish deletes draft, the id of the host's draft that it publishes, when one is given.
export function putInvitation(db, { id, host, linkKey, record, version, draft, dailyEvents, lang, now }) {
  const published = (tx) =>
    draft ? tx.query('delete from drafts where id = $1 and account_id = $2', [draft, host.id]) : null;
  return db.transaction(async (tx) => {
    const exists = (await tx.query('select 1 from events where id = $1', [id])).rows.length > 0;
    if (exists) {
      const event = await verifyHost(tx, id, host);
      if (version === undefined) return { status: 200, body: { version: event.version, created: false } };
      if (version !== event.version) {
        throw new Refusal(409, 'eventChanged', { ...projectInvitation(event), version: event.version });
      }
      if (modeOf(event.d) === 'guestList' && !record.d.date) throw new Refusal(400, 'guestListDate');
      const next = mergeRepublish(event.d, record.d);
      await tx.query(
        'update events set t = $2, d = $3::text::jsonb, version = version + 1, updated_at = now() where id = $1',
        [id, record.t, JSON.stringify(next)],
      );
      await published(tx);
      return { status: 200, body: { version: event.version + 1, created: false } };
    }
    if (await isEnded(tx, id)) throw new Refusal(410, 'eventEnded');
    if (version !== undefined) throw new Refusal(404, 'eventMissing');
    if (!host.verified) throw new Refusal(403, 'verifyFirst', { verify: true });
    if (!linkKey) throw new Refusal(401, 'unauthorized');
    if (record.d.mode === 'guestList' && !record.d.date) throw new Refusal(400, 'guestListDate');
    // The count rolls back with a refused create, so only stored invitations count.
    if ((await countToday(tx, now, `publish:${host.id}`)) > dailyEvents) {
      throw new Refusal(429, 'dailyEvents');
    }
    await tx.query(
      'insert into events (id, secret_hash, owner_id, link_key, t, d) values ($1, $2, $3, $4, $5, $6::text::jsonb)',
      [id, hash(linkKey), host.id, linkKey, record.t, JSON.stringify(record.d)],
    );
    await addCount(tx, 'invitation_publish', normalizeLang(lang));
    await published(tx);
    return { status: 201, body: { version: 1, created: true } };
  });
}

// Closes guest access and preserves the ended page even after the host or retention deletes the invitation.
export function endInvitation(db, id, host, now) {
  return db.transaction(async (tx) => {
    const event = await verifyHost(tx, id, host);
    if (event.ended) return;
    await tx.query('update events set ended_at = $2 where id = $1', [id, now.toISOString()]);
    await tx.query('insert into ended_events (id) values ($1) on conflict do nothing', [id]);
  });
}

// Deletes an invitation and its cascading rows after verifying the owner.
export function deleteInvitation(db, id, host) {
  return db.transaction(async (tx) => {
    await verifyHost(tx, id, host, { ownerOnly: true });
    await tx.query('delete from events where id = $1', [id]);
  });
}
