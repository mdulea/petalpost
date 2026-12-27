// Where the editor keeps the host's invitation draft. A signed-out host's draft stays in this browser's storage. A
// signed-in host's drafts are in their account, through the draft routes of server/routes/drafts.js, so a draft opens
// in any browser of the account, and signing in moves this browser's drafts there. No DOM access, so
// tests/check-dom-free.js runs it in Node.
//
// A store has the methods the editor calls:
// - save(state) keeps the editor state {t, d, draftId?, publishedEvent}.
// - keepEvent(state) keeps state.publishedEvent after a publish and returns false when storage refused it.
// - storedEvent() is the event identity that another tab may have stored, or null.
// - publish(state, send) runs send(draftId) once every earlier save has arrived, and holds later saves until send
//   settles. send publishes, applies the result to state and resolves the API result. A published draft is gone from
//   the account, so the next save starts a draft of changes to the invitation.
// - tracksChanges is true when a published invitation has a draftId only while it has unpublished changes.
// - returnAddress(state) keeps the draft and gives the search part of the editor address that opens it again, such as
//   ?draft=<id>, for a host who leaves for the account pages.
import {
  clearStoredInvite,
  openInvite,
  savePublishedEvent,
  saveDraft,
  storedInvite,
  storedPublishedEvent,
} from './invite.js';
import { ID_PATTERN, newId } from './rsvp.js';

const LANGS = ['en', 'ro'];
// The statuses of a draft save whose invitation the account does not manage: another account's, deleted or ended.
const NOT_MANAGED = [403, 404, 410];

// The {id, version} of the published invitation whose changes the state holds, or null for a new invitation.
const liveEvent = (state) =>
  state.publishedEvent && state.publishedEvent.version !== null
    ? { id: state.publishedEvent.id, version: state.publishedEvent.version }
    : null;

// ?event=<id> opens the draft of changes to a published invitation, ?draft=<id> a draft of a new one, and an empty
// search a new invitation.
function draftAddress(state) {
  const event = liveEvent(state);
  if (event) return `?event=${event.id}`;
  return state.draftId ? `?draft=${state.draftId}` : '';
}

// The draft in this browser's storage under lang.
export function browserDrafts(storage, lang) {
  return {
    tracksChanges: false,
    save: (state) => saveDraft(state, storage, lang),
    keepEvent: (state) => savePublishedEvent(state, storage, lang),
    storedEvent: () => storedPublishedEvent(storage, lang),
    publish: (state, send) => send(undefined),
    // The draft gets an id, so the account holds it under this id once the host signs in.
    returnAddress(state) {
      state.draftId ??= newId();
      saveDraft(state, storage, lang);
      return draftAddress(state);
    },
  };
}

// The drafts of the signed-in account. One save is in flight at a time and sends the state as it is then, so saves
// arrive in order and the last one holds the latest change. A new invitation gets its draft id at its first save.
// onAddress(search) runs when the draft's address changes, and onFailed(message) when a save fails.
export function accountDrafts(client, { onAddress, onFailed }) {
  let running = null;
  let pending = null;
  // True while a publish is in flight, which holds later saves until its result is applied.
  let held = false;

  async function run() {
    while (pending && !held) {
      const state = pending;
      pending = null;
      if (!state.draftId) {
        state.draftId = newId();
        onAddress(draftAddress(state));
      }
      const result = await client.saveDraft(state.draftId, state, liveEvent(state));
      if (!result.ok) onFailed(result.message);
    }
  }

  // Starts the save loop unless it runs or a publish holds it. A save that arrives as the loop ends starts it again.
  function start() {
    if (running || held || !pending) return;
    running = run().finally(() => {
      running = null;
      start();
    });
  }

  return {
    tracksChanges: true,
    save(state) {
      pending = state;
      start();
    },
    keepEvent(state) {
      onAddress(draftAddress(state));
      return true;
    },
    storedEvent: () => null,
    async publish(state, send) {
      while (running) await running;
      held = true;
      const draftId = state.draftId;
      try {
        const result = await send(draftId);
        if (result.ok && state.draftId === draftId) state.draftId = undefined;
        return result;
      } finally {
        held = false;
        start();
      }
    },
    returnAddress: (state) => draftAddress(state),
  };
}

// Opens the editor state of a signed-in host from the account: the draft of ?event=<id> or ?draft=<id> in search, or a
// new invitation. Gives {state, notice}, where notice is the message to show when the draft did not open and a new
// invitation opened instead, or null when the session has ended and the browser's draft applies.
export async function openAccountDraft(client, search, lang) {
  const params = new URLSearchParams(search);
  const eventId = ID_PATTERN.test(params.get('event') ?? '') ? params.get('event') : null;
  const draftId = ID_PATTERN.test(params.get('draft') ?? '') ? params.get('draft') : null;
  let opened = null;
  let result;
  if (eventId) {
    result = await client.loadEventDraft(eventId);
    if (result.ok) {
      const { draftId: id, t, d, version } = result.data;
      opened = { draft: { id, t, d }, event: { id: eventId, secret: null, version } };
    }
  } else if (draftId) {
    result = await client.loadDraft(draftId);
    if (result.ok) {
      const { t, d, eventId: id, eventVersion: version } = result.data;
      opened = { draft: { id: draftId, t, d }, event: id ? { id, secret: null, version } : null };
    }
  } else {
    result = await client.loadAccount();
  }
  if (result.status === 401) return null;
  const state = openInvite({
    search,
    draft: opened && JSON.stringify(opened.draft),
    publishedEvent: opened?.event ? JSON.stringify(opened.event) : null,
    lang,
  });
  return { state, notice: result.ok ? null : result.message };
}

// Moves the drafts in this browser's storage, in each language, to the signed-in account, under the id each already
// has, and removes them from storage once the account holds them. A draft of changes to an invitation that the account
// does not manage moves as a draft of a new invitation. A draft that fails to move stays in storage.
export async function moveBrowserDrafts(client, storage) {
  for (const lang of LANGS) {
    const stored = storedInvite(storage, lang);
    if (!stored.draft) continue;
    const state = openInvite({ ...stored, lang });
    const id = state.draftId ?? newId();
    const event = liveEvent(state);
    let result = await client.saveDraft(id, state, event);
    if (event && NOT_MANAGED.includes(result.status)) result = await client.saveDraft(id, state, null);
    if (result.ok) clearStoredInvite(storage, lang);
  }
}
