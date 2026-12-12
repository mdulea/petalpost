// Browser HTTP client and anonymous action counter for /api paths. Separated from public/js/rsvp.js so server
// modules never pull browser transport code or UI string tables. No DOM access, so tests/check-dom-free.js runs it
// in Node.
import { UI, normalizeLang } from './i18n.js';
import { API_BODY_LIMIT } from './rsvp.js';

// A counter for the page language: count(action) sends {action, lang} to /api/stats through beacon, which has the
// navigator.sendBeacon shape. A failed send is ignored, so counting never delays or blocks the action.
export function createCounter(beacon, lang) {
  const code = normalizeLang(lang);
  return (action) => {
    try {
      beacon('/api/stats', JSON.stringify({ action, lang: code }));
    } catch {
      // Counting is approximate by design.
    }
  };
}

/**
 * The API client. fetchFn has the fetch shape and receives relative /api paths.
 * Every method resolves {ok, status, data, message} and never throws: data is the parsed JSON body or null,
 * message is null on success and text to show the user on failure, and status is 0 when the network failed.
 * When onEnded is supplied, a 410 response invokes onEnded({status: 410, data, message}) before resolving.
 * Credentials are {id, secret, version}; version is null before the first successful write. The host methods send only
 * the session cookie, so they read only cred.id. publish sends cred.secret, the invitation's link key, which a create
 * needs, and claimInvitation sends cred.secret, the management secret of an invitation from before accounts.
 * @param {typeof fetch} [fetchFn]
 * @param {{ lang?: string, onEnded?: (info: { status: number, data: any, message: string }) => void }} [options]
 */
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

  // A create, with cred.version null, that the server reports as already done after a lost confirmation
  // repeats at once as an update with the returned version, so the newer fields still apply.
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
    // Creates the event, or updates it when cred.version is set. record is the editor's {t, d}. The page language
    // goes with it for the server's count. draftId, when given, names the account's draft that the publish deletes.
    // data is {version, created}.
    publish: (cred, record, draftId = undefined) =>
      save(eventPath(cred.id), cred, { t: record.t, d: record.d, lang: code, draft: draftId }),
    // Gives the invitation without an owner, whose management secret cred.secret is, to the signed-in account; data is
    // null. A 401 means signed out, and a 403 with data.verify means the email address is unconfirmed.
    claimInvitation: (cred) => call('POST', `${eventPath(cred.id)}/claim`, cred.secret, {}),
    // Co-host management is owner-only. Invite acceptance uses the token and the signed-in account.
    listCoHosts: (cred) => call('GET', `${eventPath(cred.id)}/co-hosts`),
    createCoHostInvite: (cred) => call('POST', `${eventPath(cred.id)}/co-host-invites`),
    revokeCoHostInvite: (cred, id) => call('DELETE', `${eventPath(cred.id)}/co-host-invites/${encodeURIComponent(id)}`),
    removeCoHost: (cred, id) => call('DELETE', `${eventPath(cred.id)}/co-hosts/${encodeURIComponent(id)}`),
    acceptCoHostInvite: (id, token) => call('POST', `${eventPath(id)}/co-host-invites/accept`, token),

    // Public presentation fields {t, d} of an event.
    loadEvent: (id) => call('GET', eventPath(id)),
    // Guest reads show only shared, unhidden wishes. Tracker reads include all wishes.
    loadWishes: (id) => call('GET', wishesPath(id)),
    leaveWish: (eventId, id, wish) => call('PUT', `${wishesPath(eventId)}/${encodeURIComponent(id)}`, null, wish),
    loadHostWishes: (cred) => call('GET', `${wishesPath(cred.id)}/manage`),
    setWishesVisible: (cred, visible) => call('PATCH', `${wishesPath(cred.id)}/manage`, null, { visible }),
    setWishHidden: (cred, id, hidden) =>
      call('PATCH', `${wishesPath(cred.id)}/${encodeURIComponent(id)}`, null, { hidden }),
    saveUpdate: (cred, updateNotice) => call('PATCH', eventPath(cred.id), null, { updateNotice }),
    // Closes guest access while preserving the tracker; data is null.
    endEvent: (cred) => call('POST', `${eventPath(cred.id)}/end`),
    // Removes the event and every reply to it; data is null.
    deleteEvent: (cred) => call('DELETE', eventPath(cred.id), null),
    // Switches the invitation between open and guestList modes; data is {mode, version}.
    switchMode: (cred, mode) => call('PATCH', `${eventPath(cred.id)}/mode`, null, { mode }),
    // data is {t, d, version, responses, totals}, with parties, tables and each unattached reply's id in guest-list
    // mode.
    loadResponses: (cred) => call('GET', `${eventPath(cred.id)}/responses`, null),
    // Attaches an earlier unattached reply to a party without a reply; data is null.
    attachReply: (cred, responseId, partyId) =>
      call('POST', `${replyPath(cred.id, responseId)}/attach`, null, { partyId }),
    // Creates the guest's reply {name, attending, partySize, answers?, note}, or updates it when cred.version is set.
    // The page language goes with it for the server's count. data is {version, created}.
    saveReply: (eventId, cred, reply) => save(replyPath(eventId, cred.id), cred, { ...reply, lang: code }),
    // data is {name, attending, partySize, answers?, note, version}.
    loadReply: (eventId, cred) => call('GET', replyPath(eventId, cred.id), cred.secret),
    // Removes the guest's reply at cred.version; a reply that is already gone counts as withdrawn. data is null.
    withdrawReply: (eventId, cred) =>
      call('DELETE', replyPath(eventId, cred.id), cred.secret, { version: cred.version }),
    // Adds one party using an id that the tracker can reuse after a lost confirmation.
    addParty: (cred, id, party) => call('PUT', partyPath(cred.id, id), null, { ...party, lang: code }),
    // Revokes or regenerates a party's links.
    changePartyLink: (cred, id, action, linkGeneration = null) =>
      call('PATCH', `${partyPath(cred.id, id)}/link`, null, { action, linkGeneration }),
    // Adds entries with retryable ids. added counts the entries the API confirmed, including replays.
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
    // Invites the parties of ids to the sub-events of subEventIds; data is null.
    setPartySubEvents: (cred, ids, subEventIds) =>
      call('PATCH', `${eventPath(cred.id)}/parties`, null, { ids, subEvents: subEventIds }),
    // Sets, changes or clears (null) the RSVP deadline of a guest-list invitation.
    setDeadline: (cred, deadline) => call('PATCH', `${eventPath(cred.id)}/deadline`, null, { deadline }),
    // Lets the host record or edit a party's reply in the tracker, even after the RSVP deadline.
    saveHostPartyReply: (cred, id, reply) => call('PATCH', `${partyPath(cred.id, id)}/reply`, null, reply),
    // Creates a table with a reusable id or updates the current version.
    saveTable: (cred, id, table) => call('PUT', tablePath(cred.id, id), null, table),
    removeTable: (cred, id, version) => call('DELETE', tablePath(cred.id, id), null, { version }),
    // Publishes the seating plan with true and unpublishes it with false.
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
    // Sets a party's reply seats from the tracker; data is {version}.
    setPartySeats: (cred, id, update) => call('PATCH', `${partyPath(cred.id, id)}/seats`, null, update),
    // The account routes. The session cookie goes with each request, so no method takes a credential. A sign-up and a
    // new verification link send their page language for the email; data is {} for both.
    signUp: (email, password) => call('POST', '/api/account/sign-up', null, { email, password, lang: code }),
    verifyEmail: (token) => call('POST', '/api/account/verify', null, { token }),
    resendVerification: () => call('POST', '/api/account/verification', null, { lang: code }),
    // data is {email, verified}.
    signInAccount: (email, password) => call('POST', '/api/account/sign-in', null, { email, password }),
    signOut: () => call('POST', '/api/account/sign-out', null, {}),
    // data is {email, verified} for a signed-in host; a signed-out one gets status 401.
    loadAccount: () => call('GET', '/api/account'),
    // data is {invitations: [{id, t, d}]}, the invitations the account owns or co-hosts, newest first.
    loadInvitations: () => call('GET', '/api/account/invitations'),
    // Emails a reset link in the page language when the address has an account; data is {} either way.
    requestReset: (email) => call('POST', '/api/account/reset-request', null, { email, lang: code }),
    // Sets the password through the token of a reset link; data is {}.
    resetPassword: (token, password) => call('POST', '/api/account/reset', null, { token, password }),
    // Sets a new password after checking the current one and ends the account's other sessions; data is {}.
    changePassword: (current, password) => call('POST', '/api/account/password', null, { current, password }),
    // Ends every session of the account, this browser's too; data is null.
    signOutEverywhere: () => call('POST', '/api/account/sign-out-everywhere', null, {}),
    // Emails a confirmation link to the new address in the page language after checking the password; the address
    // changes once the host opens the link. data is {}.
    changeEmail: (email, password) => call('POST', '/api/account/email', null, { email, password, lang: code }),
    // data is the account export: {exportedAt, account, invitations, coHostedInvitations, drafts}.
    exportAccount: () => call('GET', '/api/account/export'),
    // Deletes the account with its sessions, invitations and their replies after checking the password; data is null.
    deleteAccount: (password) => call('POST', '/api/account/delete', null, { password }),
    // The account's invitation drafts. data is {drafts: [{id, t, d, eventId, updatedAt}]}, newest change first.
    loadDrafts: () => call('GET', '/api/account/drafts'),
    // data is {t, d, eventId, eventVersion}.
    loadDraft: (id) => call('GET', `/api/drafts/${encodeURIComponent(id)}`),
    // Creates or replaces the draft id with record {t, d}. event is the {id, version} of the published invitation
    // whose changes the draft holds, or null. data is {updatedAt}.
    saveDraft: (id, record, event = null) =>
      call('PUT', `/api/drafts/${encodeURIComponent(id)}`, null, { t: record.t, d: record.d, event }),
    // data is null; a draft that is already gone counts as deleted.
    deleteDraft: (id) => call('DELETE', `/api/drafts/${encodeURIComponent(id)}`),
    // The account's draft of changes to the published invitation id, or the invitation itself with draftId null.
    // data is {draftId, t, d, version}.
    loadEventDraft: (id) => call('GET', `${eventPath(id)}/draft`),
  };
}
