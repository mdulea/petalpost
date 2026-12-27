import { modeOf } from './invite.js';
import { partyLinkPrefix, readCredential } from './rsvp.js';

export function classifyGuestLink({ eventId, hash = '' }) {
  const prefix = partyLinkPrefix(hash);
  if (prefix) {
    const credential = readCredential(hash, prefix);
    if (!credential) return { kind: 'malformedParty', eventId, prefix };
    return { kind: prefix === 'v=' ? 'view' : 'personal', eventId, credential };
  }
  const replyCredential = readCredential(hash, 'r=');
  return {
    kind: 'open',
    eventId,
    isReplyEdit: hash.startsWith('#r='),
    replyCredential,
  };
}

export function resolveGuestLoad(route, result) {
  if (route.kind === 'view' || route.kind === 'personal') {
    if (!result.ok) {
      return {
        kind: 'unavailable',
        heading: result.status === 410 ? 'ended' : 'loadFailed',
        message: result.message,
      };
    }
    return { kind: route.kind, data: result.data };
  }
  if (!result.ok) {
    return {
      kind: 'error',
      heading: result.status === 410 ? 'ended' : result.status === 404 ? 'missing' : 'loadFailed',
      message: result.message,
    };
  }
  if (modeOf(result.data.d) === 'guestList') {
    return { kind: 'guestListPublic', data: result.data, showReplyLinkUnavailable: route.isReplyEdit };
  }
  return { kind: 'openForm', data: result.data, loadReplyCredential: route.replyCredential };
}

export const shouldReloadOnHashChange = (route, nextHash = '') =>
  route.kind === 'view' ||
  route.kind === 'personal' ||
  route.kind === 'malformedParty' ||
  Boolean(route.isReplyEdit) ||
  Boolean(partyLinkPrefix(nextHash)) ||
  nextHash.startsWith('#r=');
