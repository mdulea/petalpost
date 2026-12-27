import { PARTY_LIMITS, partyStatus, subEventTally } from './rsvp.js';

export function validPartyName(name) {
  const length = [...name].length;
  return length > 0 && length <= PARTY_LIMITS.name && !/\p{Cc}/u.test(name);
}

export const parsePartyNames = (text) =>
  text
    .split(/\r\n|[\r\n]/)
    .map((line) => line.trim())
    .filter(Boolean);

export function partyTotals(parties, unattached = []) {
  let accepted = 0;
  let declined = 0;
  let pending = 0;
  for (const { reply } of parties) {
    if (!reply) pending++;
    else if (reply.attending) accepted += reply.partySize;
    else declined++;
  }
  for (const reply of unattached) {
    if (reply.attending) accepted += reply.partySize;
    else declined++;
  }
  return { accepted, declined, pending };
}

export function attendanceCounts(parties, earlier) {
  const { accepted, declined, pending } = partyTotals(parties);
  const attending = parties.length - declined - pending;
  const people = accepted + partyTotals([], earlier).accepted;
  return { people, attending, declined, pending };
}

export const partySubEventTally = (ids, parties, unattached = []) =>
  ids.map((id) => {
    const invited = parties.filter((party) => party.subEvents.includes(id));
    const replies = invited.map((party) => party.reply).filter(Boolean);
    const [totals] = subEventTally([id], [...replies, ...unattached]);
    return { ...totals, pending: invited.length - replies.length };
  });

export const normalizePartySearch = (text) => text.trim().toLocaleLowerCase().normalize();

export const PARTY_FILTERS = ['all', 'attending', 'declined', 'pending', 'notOpened', 'opened'];

export const recentParties = (parties) =>
  [...parties].sort((a, b) => (b.reply?.updatedAt ?? '').localeCompare(a.reply?.updatedAt ?? ''));

export const partyReplyKind = (party) => (party.reply ? (party.reply.attending ? 'attending' : 'declined') : 'pending');

function matchesStatusFilter(party, filter) {
  if (filter === 'all') return true;
  const kind = partyReplyKind(party);
  return filter === kind || (kind === 'pending' && filter === partyStatus(party));
}

export const partyMatches = (party, query, filter, subEvent = 'all') =>
  party.name.toLocaleLowerCase().normalize().includes(query) &&
  matchesStatusFilter(party, filter) &&
  (subEvent === 'all' || party.subEvents.includes(subEvent));
