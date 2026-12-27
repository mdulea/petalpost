import { parsePartyNames, validPartyName } from '../guest-list.js';
import { newId, PARTY_LIMITS } from '../rsvp.js';

export function prepareBatch(retry, { text, defaultSeats, lang, existingCount, makeId = newId }) {
  if (retry) return { ok: true, batch: retry };
  const names = parsePartyNames(text);
  if (!names.length || !names.every(validPartyName)) return { ok: false, error: 'invalidName' };
  if (existingCount + names.length > PARTY_LIMITS.count) return { ok: false, error: 'limit' };
  return {
    ok: true,
    batch: {
      entries: names.map((name) => ({ name, id: makeId() })),
      defaultSeats,
      lang,
    },
  };
}

export function applyBatchResult(batch, result) {
  const remaining = batch.entries.slice(result.added ?? 0);
  if (result.ok) {
    return { retry: null, locked: false, reset: true, remainingText: '', partial: false, retryable: false };
  }
  const retryable = (result.status === 0 || result.status >= 500) && remaining.length > 0;
  const retry = retryable ? { ...batch, entries: remaining } : null;
  return {
    retry,
    locked: Boolean(retry),
    reset: false,
    remainingText: remaining.map(({ name }) => name).join('\n'),
    partial: Boolean(result.added),
    retryable,
  };
}
