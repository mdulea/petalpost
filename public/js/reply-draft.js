function attempt(action) {
  try {
    return action() ?? null;
  } catch {
    return null;
  }
}

export function replyDraft(eventId, { replyId = null, partyId = null, storage = attempt(() => sessionStorage) } = {}) {
  const invitation = `petalpost-reply:${eventId}`;
  const link = (id) => `${invitation}:${id}`;
  let name = partyId ? `${invitation}:party:${partyId}` : replyId ? link(replyId) : invitation;
  let version = null;
  const clear = () => attempt(() => storage.removeItem(name));
  function save(values) {
    return attempt(() => {
      storage.setItem(name, JSON.stringify({ version, values }));
      return true;
    });
  }
  async function write(request, withdraw = false) {
    const result = await request();
    if (result.ok) {
      clear();
      version = withdraw ? null : result.data.version;
      if (withdraw && !partyId) name = invitation;
    } else if (result.status === 409) {
      clear();
      version = partyId ? (result.data.reply?.version ?? null) : result.data.version;
    }
    return result;
  }
  return {
    load(savedVersion = null, closed = false) {
      version = savedVersion;
      if (closed) return null;
      const stored = attempt(() => JSON.parse(storage.getItem(name)));
      if (!stored?.values || typeof stored.values !== 'object') return null;
      if (stored.version === version) return stored.values;
      clear();
      return null;
    },
    save,
    submit(values, request, id = undefined) {
      const previous = name;
      if (id) name = link(id);
      if (save(values) && previous !== name) attempt(() => storage.removeItem(previous));
      return write(request);
    },
    withdraw: (request) => write(request, true),
  };
}
