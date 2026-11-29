// Deep published-invitation lifecycle module: lookup, ended-invitation resolution, the one host access check of every
// tracker and invitation-management route (without exposing secret_hash or link_key), editor republish merging,
// tracker settings updates, and public/host payload projection.
//
// A host is the {secret, account} of a request from hostOf: the Bearer secret, which is a management secret or a
// passkey access token, and the signed-in account {id, email, verified}, each null when absent.
import { isValidDate } from '../public/js/countdown.js';
import { normalizeLang } from '../public/js/i18n.js';
import { modeOf } from '../public/js/invite.js';
import { SECRET_PATTERN } from '../public/js/rsvp.js';
import { isSeatingPublished } from '../public/js/seating.js';
import { countToday, signedInAccount } from './accounts.js';
import { addCount, hash, matches, Refusal } from './routes/shared.js';

export const DAILY_EVENTS = 20;

// True when the retention job deleted this guest-list invitation after its event.
export async function isEnded(db, id) {
  return (await db.query('select 1 from ended_events where id = $1', [id])).rows.length > 0;
}

// Resolves a published invitation for HTML/public rendering without throwing: status is 200, 410 (ended) or 404.
export async function findInvitation(db, id) {
  const event = (await db.query('select t, d, version from events where id = $1', [id])).rows[0] ?? null;
  if (event) return { status: 200, event };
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
  const event = (await db.query(`select t, d, version from events where id = $1${lock ? ` for ${lock}` : ''}`, [id]))
    .rows[0];
  if (event) return event;
  const ended = await isEnded(db, id);
  throw new Refusal(ended ? 410 : 404, ended ? 'eventEnded' : 'eventMissing');
}

// The host of the request, or a 401 Refusal when it carries neither a well-formed Bearer secret nor a session.
/**
 * @param {any} db
 * @param {Request} request
 * @param {Date} now
 * @returns {Promise<{ secret: string | null, account: { id: string, email: string, verified: boolean } | null }>}
 */
export async function hostOf(db, request, now) {
  const bearer = (request.headers.get('authorization') || '').match(/^Bearer (\S+)$/)?.[1];
  const secret = bearer && SECRET_PATTERN.test(bearer) ? bearer : null;
  const account = await signedInAccount(db, request, now);
  if (!secret && !account) throw new Refusal(401, 'unauthorized');
  return { secret, account };
}

// The one host access check: allows the session of the owning account, the management secret or, when token is
// allowed, a passkey sign-in access token. Returns the invitation with auth ('account' | 'secret' | 'token') and
// linkKey, the key its party links derive from, or null when the server does not know it. It never exposes the
// stored secret hash.
/**
 * @param {any} tx
 * @param {string} id
 * @param {{ secret: string | null, account: { id: string } | null }} host
 * @param {{ lock?: 'update' | 'key share' | false, token?: boolean }} [options]
 */
export async function verifyHost(tx, id, host, options = {}) {
  const { lock = 'update', token = true } = options;
  const row = (
    await tx.query(
      `select secret_hash, owner_id, link_key, version, t, d from events where id = $1${lock ? ` for ${lock}` : ''}`,
      [id],
    )
  ).rows[0];
  if (!row) {
    const ended = await isEnded(tx, id);
    throw new Refusal(ended ? 410 : 404, ended ? 'eventEnded' : 'eventMissing');
  }
  const event = { id, version: row.version, t: row.t, d: row.d, linkKey: row.link_key };
  if (host.account && host.account.id === row.owner_id) return { ...event, auth: 'account' };
  if (host.secret && matches(host.secret, row.secret_hash)) {
    return { ...event, auth: 'secret', linkKey: row.link_key ?? host.secret };
  }
  if (token && host.secret) {
    const access = (
      await tx.query('select expires_at > now() as live from access_tokens where token_hash = $1 and event_id = $2', [
        hash(host.secret),
        id,
      ])
    ).rows[0];
    if (access?.live) return { ...event, auth: 'token' };
    if (access) throw new Refusal(401, 'signInExpired');
  }
  throw new Refusal(403, 'eventForbidden');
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
// with a management secret, at most dailyEvents a UTC day. Their account owns it, and the secret becomes its link key.
export function putInvitation(db, { id, host, record, version, dailyEvents, lang, now }) {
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
      return { status: 200, body: { version: event.version + 1, created: false } };
    }
    if (await isEnded(tx, id)) throw new Refusal(410, 'eventEnded');
    if (version !== undefined) throw new Refusal(404, 'eventMissing');
    if (!host.account) throw new Refusal(401, 'signedOut');
    if (!host.account.verified) throw new Refusal(403, 'verifyFirst', { verify: true });
    if (!host.secret) throw new Refusal(401, 'unauthorized');
    if (record.d.mode === 'guestList' && !record.d.date) throw new Refusal(400, 'guestListDate');
    // The count rolls back with a refused create, so only stored invitations count.
    if ((await countToday(tx, now, `publish:${host.account.id}`)) > dailyEvents) {
      throw new Refusal(429, 'dailyEvents');
    }
    await tx.query(
      'insert into events (id, secret_hash, owner_id, link_key, t, d) values ($1, $2, $3, $4, $5, $6::text::jsonb)',
      [id, hash(host.secret), host.account.id, host.secret, record.t, JSON.stringify(record.d)],
    );
    await addCount(tx, 'invitation_publish', normalizeLang(lang));
    return { status: 201, body: { version: 1, created: true } };
  });
}

// Deletes an invitation and all cascading rows after verifying the host.
export function deleteInvitation(db, id, host) {
  return db.transaction(async (tx) => {
    await verifyHost(tx, id, host);
    await tx.query('delete from events where id = $1', [id]);
  });
}
