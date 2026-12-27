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

export function tabStorage() {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}
