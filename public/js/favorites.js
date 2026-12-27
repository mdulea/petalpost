const KEY = 'petalpost:favorites';

export function createFavorites(storage) {
  let kept = [];
  const read = () => {
    try {
      const ids = JSON.parse(storage?.getItem(KEY) ?? 'null');
      return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : kept;
    } catch {
      return kept;
    }
  };
  function persist() {
    try {
      storage?.setItem(KEY, JSON.stringify(kept));
    } catch {
      return;
    }
  }
  return {
    has: (id) => read().includes(id),
    list: read,

    toggle(id) {
      const ids = read();
      const added = !ids.includes(id);
      kept = added ? [...ids, id] : ids.filter((other) => other !== id);
      persist();
      return added;
    },
  };
}
