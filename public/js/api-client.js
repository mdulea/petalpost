import { UI, normalizeLang } from './i18n.js';
import { API_BODY_LIMIT } from './rsvp.js';

export function createCounter(beacon, lang) {
  const code = normalizeLang(lang);
  return (action) => {
    try {
      beacon('/api/stats', JSON.stringify({ action, lang: code }));
    } catch {
      return;
    }
  };
}

export function createClient(fetchFn = fetch, { lang = 'en', onEnded = undefined } = {}) {
  const code = normalizeLang(lang);
  const copy = UI[code].rsvp;

  async function call(method, path, secret, body) {
    const headers = {};
    if (code !== 'en') headers['accept-language'] = code;
    if (secret) headers.authorization = `Bearer ${secret}`;
    if (body) headers['content-type'] = 'application/json';
    let response;
    try {
      response = await fetchFn(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    } catch {
      return { ok: false, status: 0, data: null, message: copy.offline };
    }
    let data = null;
    try {
      if (response.status !== 204) data = await response.json();
    } catch {
      data = null;
    }
    if (response.ok) return { ok: true, status: response.status, data, message: null };
    const message = typeof data?.error === 'string' ? data.error : copy.unexpected;
    if (response.status === 410) onEnded?.({ status: 410, data, message });
    return { ok: false, status: response.status, data, message };
  }

  async function save(path, cred, body) {
    const put = (version) => call('PUT', path, cred.secret, { ...body, version });
    const result = await put(cred.version ?? undefined);
    return cred.version == null && result.ok && !result.data.created ? put(result.data.version) : result;
  }

  const eventPath = (id) => `/api/events/${encodeURIComponent(id)}`;
  const replyPath = (eventId, id) => `${eventPath(eventId)}/responses/${encodeURIComponent(id)}`;
  const partyPath = (eventId, id) => `${eventPath(eventId)}/parties/${encodeURIComponent(id)}`;
  const wishesPath = (id) => `${eventPath(id)}/wishes`;
  const managePartyPath = (eventId, id) => `${partyPath(eventId, id)}/manage`;
  const tablePath = (eventId, id) => `${eventPath(eventId)}/tables/${encodeURIComponent(id)}`;

  return {
    publish: (cred, record, draftId = undefined) =>
      save(eventPath(cred.id), cred, { t: record.t, d: record.d, lang: code, draft: draftId }),

    listCoHosts: (cred) => call('GET', `${eventPath(cred.id)}/co-hosts`),
    createCoHostInvite: (cred) => call('POST', `${eventPath(cred.id)}/co-host-invites`),
    revokeCoHostInvite: (cred, id) => call('DELETE', `${eventPath(cred.id)}/co-host-invites/${encodeURIComponent(id)}`),
    removeCoHost: (cred, id) => call('DELETE', `${eventPath(cred.id)}/co-hosts/${encodeURIComponent(id)}`),
    acceptCoHostInvite: (id, token) => call('POST', `${eventPath(id)}/co-host-invites/accept`, token),

    loadEvent: (id) => call('GET', eventPath(id)),

    loadWishes: (id) => call('GET', wishesPath(id)),
    leaveWish: (eventId, id, wish) => call('PUT', `${wishesPath(eventId)}/${encodeURIComponent(id)}`, null, wish),
    loadHostWishes: (cred) => call('GET', `${wishesPath(cred.id)}/manage`),
    setWishesVisible: (cred, visible) => call('PATCH', `${wishesPath(cred.id)}/manage`, null, { visible }),
    setWishHidden: (cred, id, hidden) =>
      call('PATCH', `${wishesPath(cred.id)}/${encodeURIComponent(id)}`, null, { hidden }),
    saveUpdate: (cred, updateNotice) => call('PATCH', eventPath(cred.id), null, { updateNotice }),

    endEvent: (cred) => call('POST', `${eventPath(cred.id)}/end`),

    deleteEvent: (cred) => call('DELETE', eventPath(cred.id), null),

    switchMode: (cred, mode) => call('PATCH', `${eventPath(cred.id)}/mode`, null, { mode }),

    loadResponses: (cred) => call('GET', `${eventPath(cred.id)}/responses`, null),

    attachReply: (cred, responseId, partyId) =>
      call('POST', `${replyPath(cred.id, responseId)}/attach`, null, { partyId }),

    saveReply: (eventId, cred, reply) => save(replyPath(eventId, cred.id), cred, { ...reply, lang: code }),

    loadReply: (eventId, cred) => call('GET', replyPath(eventId, cred.id), cred.secret),

    withdrawReply: (eventId, cred) =>
      call('DELETE', replyPath(eventId, cred.id), cred.secret, { version: cred.version }),

    addParty: (cred, id, party) => call('PUT', partyPath(cred.id, id), null, { ...party, lang: code }),

    changePartyLink: (cred, id, action, linkGeneration = null) =>
      call('PATCH', `${partyPath(cred.id, id)}/link`, null, { action, linkGeneration }),

    async addParties(cred, entries, defaultSeats, lang = code) {
      const path = `${eventPath(cred.id)}/parties`;
      const encoder = new TextEncoder();
      let added = 0;
      while (added < entries.length) {
        const body = { entries: [], defaultSeats, lang };
        for (const entry of entries.slice(added)) {
          body.entries.push(entry);
          if (encoder.encode(JSON.stringify(body)).byteLength <= API_BODY_LIMIT) continue;
          if (body.entries.length > 1) body.entries.pop();
          break;
        }
        const result = await call('POST', path, null, body);
        if (!result.ok) return { ...result, added };
        added += body.entries.length;
      }
      return { ok: true, added };
    },

    setPartySubEvents: (cred, ids, subEventIds) =>
      call('PATCH', `${eventPath(cred.id)}/parties`, null, { ids, subEvents: subEventIds }),

    setDeadline: (cred, deadline) => call('PATCH', `${eventPath(cred.id)}/deadline`, null, { deadline }),

    saveHostPartyReply: (cred, id, reply) => call('PATCH', `${partyPath(cred.id, id)}/reply`, null, reply),

    saveTable: (cred, id, table) => call('PUT', tablePath(cred.id, id), null, table),
    removeTable: (cred, id, version) => call('DELETE', tablePath(cred.id, id), null, { version }),

    setSeatingPublished: (cred, published) => call('PATCH', `${eventPath(cred.id)}/seating`, null, { published }),
    assignParty: (cred, id, tableId) => call('PATCH', `${partyPath(cred.id, id)}/table`, null, { tableId }),
    loadParty: (eventId, cred) => call('GET', partyPath(eventId, cred.id), cred.secret),
    renameParty: (cred, id, name) => call('PATCH', managePartyPath(cred.id, id), null, { name }),
    deleteParty: (cred, id) => call('DELETE', managePartyPath(cred.id, id), null),
    savePartyReply: (eventId, cred, reply) =>
      call('PATCH', partyPath(eventId, cred.id), cred.secret, { ...reply, version: cred.version, lang: code }),
    withdrawPartyReply: (eventId, cred) =>
      call('DELETE', partyPath(eventId, cred.id), cred.secret, { version: cred.version }),
    loadPartyView: (eventId, cred) => call('GET', `${partyPath(eventId, cred.id)}/view`, cred.secret),

    setPartySeats: (cred, id, update) => call('PATCH', `${partyPath(cred.id, id)}/seats`, null, update),

    signUp: (email, password) => call('POST', '/api/account/sign-up', null, { email, password, lang: code }),
    verifyEmail: (token) => call('POST', '/api/account/verify', null, { token }),
    resendVerification: () => call('POST', '/api/account/verification', null, { lang: code }),

    signInAccount: (email, password) => call('POST', '/api/account/sign-in', null, { email, password }),
    signOut: () => call('POST', '/api/account/sign-out', null, {}),

    loadAccount: () => call('GET', '/api/account'),

    loadInvitations: () => call('GET', '/api/account/invitations'),

    requestReset: (email) => call('POST', '/api/account/reset-request', null, { email, lang: code }),

    resetPassword: (token, password) => call('POST', '/api/account/reset', null, { token, password }),

    changePassword: (current, password) => call('POST', '/api/account/password', null, { current, password }),

    signOutEverywhere: () => call('POST', '/api/account/sign-out-everywhere', null, {}),

    changeEmail: (email, password) => call('POST', '/api/account/email', null, { email, password, lang: code }),

    exportAccount: () => call('GET', '/api/account/export'),

    deleteAccount: (password) => call('POST', '/api/account/delete', null, { password }),

    loadDrafts: () => call('GET', '/api/account/drafts'),

    loadDraft: (id) => call('GET', `/api/drafts/${encodeURIComponent(id)}`),

    saveDraft: (id, record, event = null) =>
      call('PUT', `/api/drafts/${encodeURIComponent(id)}`, null, { t: record.t, d: record.d, event }),

    deleteDraft: (id) => call('DELETE', `/api/drafts/${encodeURIComponent(id)}`),

    loadEventDraft: (id) => call('GET', `${eventPath(id)}/draft`),
  };
}
