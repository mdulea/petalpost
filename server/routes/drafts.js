// The invitation draft routes of server/api.js. Each one needs the session of a signed-in host, whose account owns the
// drafts it reads and writes:
//
// GET    /api/account/drafts               session; {drafts: [{id, t, d, eventId, updatedAt}]}, newest change first
// GET    /api/drafts/{id}                  session; {t, d, eventId, eventVersion}; 404 unless the account owns it
// PUT    /api/drafts/{id}                  session; {t, d, event?: {id, version} | null} creates or replaces the draft;
//                                          200 {updatedAt}; 400 when {t, d} is not an invitation that publishing takes,
//                                          apart from registry addresses, which a draft may hold unfinished;
//                                          404 when another account owns the id; 409 over DRAFTS_LIMIT drafts
// DELETE /api/drafts/{id}                  session; removes the draft; a draft that is already gone counts as removed;
//                                          204
// GET    /api/events/{id}/draft            host; {draftId, t, d, version}: the account's draft of changes to the
//                                          invitation, or the published invitation with draftId null
//
// event names the published invitation that the draft changes, and version is the invitation's version the changes
// start from. The account must pass the host access check of server/invitations.js for it. A draft of changes leaves
// the invitation as it is; publishing it through PUT /api/events/{id} with {draft} deletes the draft in the same
// transaction. An account keeps one draft of each invitation, so saving one replaces the account's earlier draft of
// that invitation. Drafts change last write wins: a host editing one draft in two browsers keeps the later save.
import { readPublished } from '../../public/js/invite.js';
import { ID_PATTERN } from '../../public/js/rsvp.js';
import { hostOf, projectInvitation, verifyHost } from '../invitations.js';
import { json, readBody, Refusal } from './shared.js';

export const DRAFTS_LIMIT = 50;

export const routes = [
  { pattern: /^\/api\/account\/drafts$/, methods: { GET: listDrafts } },
  { pattern: /^\/api\/drafts\/([^/]+)$/, methods: { GET: readDraft, PUT: saveDraft, DELETE: deleteDraft } },
  { pattern: /^\/api\/events\/([^/]+)\/draft$/, methods: { GET: readEventDraft } },
];

const accountOf = ({ db, request, now }) => hostOf(db, request, now());

// The draft's published invitation {id, version}, or null for a draft of a new invitation; a 400 Refusal otherwise.
function eventOf(body) {
  if (body.event === undefined || body.event === null) return null;
  const { id, version } = body.event;
  if (!ID_PATTERN.test(id) || !Number.isInteger(version) || version < 1) throw new Refusal(400, 'body');
  return { id, version };
}

async function listDrafts(context) {
  const account = await accountOf(context);
  const { rows } = await context.db.query(
    'select id, t, d, event_id, updated_at from drafts where account_id = $1 order by updated_at desc, id',
    [account.id],
  );
  const drafts = rows.map((row) => ({
    id: row.id,
    t: row.t,
    d: row.d,
    eventId: row.event_id,
    updatedAt: new Date(row.updated_at).toISOString(),
  }));
  return json(200, { drafts });
}

async function readDraft(context) {
  const account = await accountOf(context);
  const { rows } = await context.db.query(
    'select t, d, event_id, event_version from drafts where id = $1 and account_id = $2',
    [context.ids[0], account.id],
  );
  if (!rows[0]) throw new Refusal(404, 'draftMissing');
  const { t, d, event_id: eventId, event_version: eventVersion } = rows[0];
  return json(200, { t, d, eventId, eventVersion });
}

async function saveDraft(context) {
  const { db, request, ids, now } = context;
  const account = await accountOf(context);
  const body = await readBody(request);
  const record = readPublished(body, { draft: true });
  if (!record) throw new Refusal(400, 'invite');
  const event = eventOf(body);
  const updatedAt = now().toISOString();
  return db.transaction(async (tx) => {
    // Locking the account row serializes the account's saves, so parallel saves cannot pass the limit together.
    await tx.query('select 1 from accounts where id = $1 for update', [account.id]);
    const owner = (await tx.query('select account_id from drafts where id = $1', [ids[0]])).rows[0]?.account_id;
    if (owner && owner !== account.id) throw new Refusal(404, 'draftMissing');
    if (event) {
      await verifyHost(tx, event.id, account, { lock: 'key share' });
      await tx.query('delete from drafts where account_id = $1 and event_id = $2 and id <> $3', [
        account.id,
        event.id,
        ids[0],
      ]);
    }
    if (!owner) {
      const { rows } = await tx.query('select count(*)::int as count from drafts where account_id = $1', [account.id]);
      if (rows[0].count >= DRAFTS_LIMIT) throw new Refusal(409, 'draftLimit');
    }
    await tx.query(
      `insert into drafts (id, account_id, event_id, event_version, t, d, updated_at)
       values ($1, $2, $3, $4, $5, $6::text::jsonb, $7)
       on conflict (id) do update set event_id = $3, event_version = $4, t = $5, d = $6::text::jsonb, updated_at = $7`,
      [ids[0], account.id, event?.id ?? null, event?.version ?? null, record.t, JSON.stringify(record.d), updatedAt],
    );
    return json(200, { updatedAt });
  });
}

async function deleteDraft(context) {
  const account = await accountOf(context);
  await context.db.query('delete from drafts where id = $1 and account_id = $2', [context.ids[0], account.id]);
  return json(204, null);
}

async function readEventDraft({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  const event = await verifyHost(db, id, host, { lock: false });
  const draft = (
    await db.query('select id, t, d, event_version from drafts where account_id = $1 and event_id = $2', [host.id, id])
  ).rows[0];
  if (draft) return json(200, { draftId: draft.id, t: draft.t, d: draft.d, version: draft.event_version });
  return json(200, { draftId: null, ...projectInvitation(event), version: event.version });
}
