// Owner-only co-host management, plus acceptance by a confirmed account:
// GET /api/events/{id}/co-hosts lists members and active invites without their tokens.
// POST /api/events/{id}/co-host-invites creates a single-use link valid for seven days.
// DELETE /api/events/{id}/co-host-invites/{inviteId} revokes a pending link.
// DELETE /api/events/{id}/co-hosts/{accountId} removes a co-host.
// POST /api/events/{id}/co-host-invites/accept accepts a link using its Bearer token.
import { newId, newSecret } from '../../public/js/rsvp.js';
import { DAY_MS } from '../accounts.js';
import { hostOf, verifyHost } from '../invitations.js';
import { bearer, hash, json, Refusal } from './shared.js';

export const routes = [
  { pattern: /^\/api\/events\/([^/]+)\/co-hosts$/, methods: { GET: listCoHosts } },
  { pattern: /^\/api\/events\/([^/]+)\/co-hosts\/([^/]+)$/, methods: { DELETE: removeCoHost } },
  { pattern: /^\/api\/events\/([^/]+)\/co-host-invites$/, methods: { POST: createInvite } },
  { pattern: /^\/api\/events\/([^/]+)\/co-host-invites\/accept$/, methods: { POST: acceptInvite } },
  { pattern: /^\/api\/events\/([^/]+)\/co-host-invites\/([^/]+)$/, methods: { DELETE: revokeInvite } },
];

// The invitation row lock orders all membership changes, link use, and authorized tracker writes.
async function asOwner({ db, request, ids: [id], now }, action) {
  const host = await hostOf(db, request, now());
  return db.transaction(async (tx) => {
    await verifyHost(tx, id, host, { ownerOnly: true });
    return action(tx, id);
  });
}

function listCoHosts(context) {
  return asOwner(context, async (tx, id) => {
    const { rows: members } = await tx.query(
      `select a.id, a.email from co_hosts c join accounts a on a.id = c.account_id
       where c.event_id = $1 order by a.email, a.id`,
      [id],
    );
    const { rows } = await tx.query(
      'select id, expires_at from co_host_invites where event_id = $1 and expires_at > $2 order by expires_at, id',
      [id, context.now().toISOString()],
    );
    return json(200, {
      members,
      invites: rows.map((row) => ({ id: row.id, expiresAt: new Date(row.expires_at).toISOString() })),
    });
  });
}

function createInvite(context) {
  return asOwner(context, async (tx, id) => {
    const inviteId = newId();
    const token = newSecret();
    const now = context.now();
    const expiresAt = new Date(now.getTime() + 7 * DAY_MS).toISOString();
    await tx.query('delete from co_host_invites where event_id = $1 and expires_at <= $2', [id, now.toISOString()]);
    await tx.query('insert into co_host_invites (event_id, id, token_hash, expires_at) values ($1, $2, $3, $4)', [
      id,
      inviteId,
      hash(token),
      expiresAt,
    ]);
    return json(201, { id: inviteId, token, expiresAt });
  });
}

function revokeInvite(context) {
  return asOwner(context, async (tx, id) => {
    await tx.query('delete from co_host_invites where event_id = $1 and id = $2', [id, context.ids[1]]);
    return json(204, null);
  });
}

function removeCoHost(context) {
  return asOwner(context, async (tx, id) => {
    const accountId = context.ids[1];
    const removed = await tx.query(
      'delete from co_hosts where event_id = $1 and account_id = $2 returning account_id',
      [id, accountId],
    );
    if (removed.rows.length) {
      await tx.query('delete from drafts where event_id = $1 and account_id = $2', [id, accountId]);
    }
    return json(204, null);
  });
}

async function acceptInvite({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  if (!host.verified) throw new Refusal(403, 'verifyCoHost', { verify: true });
  const tokenHash = hash(bearer(request));
  return db.transaction(async (tx) => {
    const {
      rows: [event],
    } = await tx.query('select owner_id from events where id = $1 for update', [id]);
    if (!event?.owner_id) throw new Refusal(404, 'coHostInviteMissing');
    if (event.owner_id === host.id) throw new Refusal(409, 'coHostAlreadyOwner');
    const used = await tx.query(
      'delete from co_host_invites where event_id = $1 and token_hash = $2 and expires_at > $3 returning id',
      [id, tokenHash, now().toISOString()],
    );
    if (!used.rows.length) throw new Refusal(404, 'coHostInviteMissing');
    await tx.query('insert into co_hosts (event_id, account_id) values ($1, $2) on conflict do nothing', [id, host.id]);
    return json(204, null);
  });
}
