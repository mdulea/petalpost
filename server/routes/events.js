// The invitation routes of server/api.js:
//
// PUT /api/events/{id}                     confirmed session and the Bearer link key create, the owner's session
//                                          replays or updates; {t, d, version?, lang?, draft?}; a create or update
//                                          deletes the session's draft of id draft; 401 signed out,
//                                          403 {verify: true} unconfirmed, 429 over DAILY_EVENTS creates per account
//                                          per UTC day
// GET /api/events/{id}                     public; {t, d}
// PATCH /api/events/{id}                   host; {updateNotice} sets or removes the latest update; 204
// DELETE /api/events/{id}                  owner; removes the event and its responses; 204
// PATCH /api/events/{id}/deadline          host; {deadline} sets, changes or clears (null) the RSVP deadline
// PATCH /api/events/{id}/mode              host; {mode} switches mode; 400 without a date for the guest-list mode;
//                                          409 when parties block the open mode
// POST /api/events/{id}/end               host; closes guest access and keeps tracker data; 204
// POST /api/events/{id}/claim              confirmed session and the Bearer management secret of an invitation
//                                          without an owner; {} makes the account its owner; 204, also when the
//                                          account owns it already; 403 claimOwned for any other owner
//
// A host is the owner or a co-host, authorized by the shared invitation access check.
import { isValidDate } from '../../public/js/countdown.js';
import { MODES, readPublished, validateUpdateNotice } from '../../public/js/invite.js';
import { ID_PATTERN } from '../../public/js/rsvp.js';
import {
  claimInvitation,
  deleteInvitation,
  endInvitation,
  hostOf,
  projectInvitation,
  putInvitation,
  readInvitation,
  updateSettings,
  verifyHost,
} from '../invitations.js';
import { bearer, json, readBody, Refusal } from './shared.js';

export const routes = [
  {
    pattern: /^\/api\/events\/([^/]+)$/,
    methods: { GET: getEvent, PUT: putEvent, PATCH: saveUpdate, DELETE: deleteEvent },
  },
  { pattern: /^\/api\/events\/([^/]+)\/deadline$/, methods: { PATCH: setDeadline } },
  { pattern: /^\/api\/events\/([^/]+)\/mode$/, methods: { PATCH: switchMode } },
  { pattern: /^\/api\/events\/([^/]+)\/end$/, methods: { POST: endEvent } },
  { pattern: /^\/api\/events\/([^/]+)\/claim$/, methods: { POST: claim } },
];

async function getEvent({ db, ids: [id] }) {
  const event = await readInvitation(db, id);
  return json(200, projectInvitation(event));
}

async function putEvent({ db, request, ids: [id], dailyEvents, now }) {
  const host = await hostOf(db, request, now());
  const linkKey = request.headers.has('authorization') ? bearer(request) : null;
  const body = await readBody(request);
  const record = readPublished(body);
  if (!record) throw new Refusal(400, 'invite');
  if (body.draft !== undefined && !ID_PATTERN.test(body.draft)) throw new Refusal(400, 'body');
  const result = await putInvitation(db, {
    id,
    host,
    linkKey,
    record,
    version: body.version,
    draft: body.draft,
    dailyEvents,
    lang: body.lang,
    now: now(),
  });
  return json(result.status, result.body);
}

async function saveUpdate({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  const { updateNotice } = await readBody(request);
  const checked = validateUpdateNotice(updateNotice);
  if (!checked.ok) throw new Refusal(400, 'updateNotice');
  return db.transaction(async (tx) => {
    const event = await verifyHost(tx, id, host);
    await updateSettings(tx, id, event, { updateNotice: checked.value });
    return json(204, null);
  });
}

async function deleteEvent({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  await deleteInvitation(db, id, host);
  return json(204, null);
}

async function endEvent({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  await endInvitation(db, id, host, now());
  return json(204, null);
}

async function setDeadline({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  const { deadline } = await readBody(request);
  const normalized = deadline === null || deadline === '' ? null : deadline;
  if (normalized !== null && !isValidDate(normalized)) throw new Refusal(400, 'deadline');
  return db.transaction(async (tx) => {
    const event = await verifyHost(tx, id, host);
    const updated = await updateSettings(tx, id, event, { deadline: normalized });
    return json(200, updated);
  });
}

async function switchMode({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  const { mode } = await readBody(request);
  if (!MODES.includes(mode)) throw new Refusal(400, 'body');
  return db.transaction(async (tx) => {
    const event = await verifyHost(tx, id, host);
    const updated = await updateSettings(tx, id, event, { mode });
    return json(200, updated);
  });
}

async function claim({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  await readBody(request);
  await claimInvitation(db, id, host, request);
  return json(204, null);
}
