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

const NOT_MANAGED = [403, 404, 410];

const liveEvent = (state) =>
  state.publishedEvent && state.publishedEvent.version !== null
    ? { id: state.publishedEvent.id, version: state.publishedEvent.version }
    : null;

function draftAddress(state) {
  const event = liveEvent(state);
  if (event) return `?event=${event.id}`;
  return state.draftId ? `?draft=${state.draftId}` : '';
}

export function browserDrafts(storage, lang) {
  return {
    tracksChanges: false,
    save: (state) => saveDraft(state, storage, lang),
    keepEvent: (state) => savePublishedEvent(state, storage, lang),
    storedEvent: () => storedPublishedEvent(storage, lang),
    publish: (state, send) => send(undefined),

    returnAddress(state) {
      state.draftId ??= newId();
      saveDraft(state, storage, lang);
      return draftAddress(state);
    },
  };
}

export function accountDrafts(client, { onAddress, onFailed }) {
  let running = null;
  let pending = null;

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
