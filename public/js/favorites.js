// The designs a visitor marked with the heart, kept as template ids in this browser's local storage. A browser that
// blocks storage keeps them until the page closes. No DOM access, so the Node checks import it.
const KEY = 'petalpost:favorites';

/** @param {Pick<Storage, 'getItem' | 'setItem'> | null} storage */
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
  return {
    has: (id) => read().includes(id),
    list: read,
    // Adds or removes the design and returns whether it is now a favorite.
    toggle(id) {
      const ids = read();
      const added = !ids.includes(id);
      kept = added ? [...ids, id] : ids.filter((other) => other !== id);
      try {
        storage?.setItem(KEY, JSON.stringify(kept));
      } catch {
        // The list then lasts until the page closes.
      }
      return added;
    },
  };
}
