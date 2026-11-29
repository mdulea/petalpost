// The invitation routes of server/api.js:
//
// PUT /api/events/{id}                     confirmed session and management secret creates; {t, d, version?, lang?}
//                                          creates, replays or updates; 401 signed out, 403 {verify: true}
//                                          unconfirmed, 429 over DAILY_EVENTS creates per account per UTC day
// GET /api/events/{id}                     public; {t, d}
// PATCH /api/events/{id}                   host; {updateNotice} sets or removes the latest update; 204
// DELETE /api/events/{id}                  host; removes the event and its responses; 204
// PATCH /api/events/{id}/deadline          host, no access token; {deadline} sets, changes or clears (null) the RSVP
//                                          deadline
// PATCH /api/events/{id}/mode              host, no access token; {mode} switches mode; 400 without a date for the
//                                          guest-list mode; 409 when parties block the open mode
//
// "host" is the one access check of server/invitations.js: the owner's session, the management secret or a passkey
// access token.
import { isValidDate } from '../../public/js/countdown.js';
import { MODES, readPublished, validateUpdateNotice } from '../../public/js/invite.js';
import {
  deleteInvitation,
  hostOf,
  projectInvitation,
  putInvitation,
  readInvitation,
  updateSettings,
  verifyHost,
} from '../invitations.js';
import { json, readBody, Refusal } from './shared.js';

export const routes = [
  {
    pattern: /^\/api\/events\/([^/]+)$/,
    methods: { GET: getEvent, PUT: putEvent, PATCH: saveUpdate, DELETE: deleteEvent },
  },
  { pattern: /^\/api\/events\/([^/]+)\/deadline$/, methods: { PATCH: setDeadline } },
  { pattern: /^\/api\/events\/([^/]+)\/mode$/, methods: { PATCH: switchMode } },
];

async function getEvent({ db, ids: [id] }) {
  const event = await readInvitation(db, id);
  return json(200, projectInvitation(event));
}

async function putEvent({ db, request, ids: [id], dailyEvents, now }) {
  const host = await hostOf(db, request, now());
  const body = await readBody(request);
  const record = readPublished(body);
  if (!record) throw new Refusal(400, 'invite');
  const result = await putInvitation(db, {
    id,
    host,
    record,
    version: body.version,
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

async function setDeadline({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  const { deadline } = await readBody(request);
  const normalized = deadline === null || deadline === '' ? null : deadline;
  if (normalized !== null && !isValidDate(normalized)) throw new Refusal(400, 'deadline');
  return db.transaction(async (tx) => {
    const event = await verifyHost(tx, id, host, { token: false });
    const updated = await updateSettings(tx, id, event, { deadline: normalized });
    return json(200, updated);
  });
}

async function switchMode({ db, request, ids: [id], now }) {
  const host = await hostOf(db, request, now());
  const { mode } = await readBody(request);
  if (!MODES.includes(mode)) throw new Refusal(400, 'body');
  return db.transaction(async (tx) => {
    const event = await verifyHost(tx, id, host, { token: false });
    const updated = await updateSettings(tx, id, event, { mode });
    return json(200, updated);
  });
}
