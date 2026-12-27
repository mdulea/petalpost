// Keeps a reply that a guest has not sent, so a reload of the page does not lose it. The draft stays in this tab's
// storage and goes with the tab. DOM-free, so tests/check-reply-draft.js runs it in Node.

/**
 * The draft of one reply. storage has the sessionStorage methods, or is null when the browser blocks storage. The
 * draft holds the values of createReplyFields read() and the version of the saved reply they change, and load gives
 * them back only for that version, so a draft never hides a newer reply.
 * @param {Storage | null} storage
 * @param {string} key
 */
export function replyDraft(storage, key) {
  const name = `petalpost-reply:${key}`;
  const attempt = (action) => {
    try {
      return action() ?? null;
    } catch {
      return null;
    }
  };
  return {
    load(version = null) {
      const stored = attempt(() => JSON.parse(storage.getItem(name)));
      if (!stored || typeof stored !== 'object' || !stored.values || typeof stored.values !== 'object') return null;
      return stored.version === version ? stored.values : null;
    },
    save(values, version = null) {
      attempt(() => storage.setItem(name, JSON.stringify({ version, values })));
    },
    clear() {
      attempt(() => storage.removeItem(name));
    },
  };
}

// Reading sessionStorage throws when the browser blocks storage.
export function tabStorage() {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}
