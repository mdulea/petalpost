// DOM-free rules of the tracker's Overview tab, and the reply totals that the Overview and Guests tabs share. A view is
// the management read {mode, totals, parties, responses} that tracker sections receive. Listed in
// tests/check-dom-free.js.
import { partyTotals } from './guest-list.js';
import { UI } from './i18n.js';

// How many replies the Overview tab lists, newest first.
export const RECENT_REPLIES = 5;

/**
 * The reply totals of view as [count, label, kind] entries. An open invitation counts replies, yes replies, no replies
 * and people attending. A guest list counts accepted seats, declined parties and parties without a reply, and counts
 * the replies without a party with the accepted seats and declined parties. kind is replies, attending, declined or
 * pending.
 * @returns {[number, string, string][]}
 */
export function replyTotals({ mode, totals, parties, responses }, lang) {
  if (mode === 'guestList') {
    const words = UI[lang].guestList;
    const { accepted, declined, pending } = partyTotals(parties, responses);
    return [
      [accepted, words.acceptedSeats(accepted), 'attending'],
      [declined, words.declinedParties(declined), 'declined'],
      [pending, words.pendingParties(pending), 'pending'],
    ];
  }
  const copy = UI[lang].manage;
  const { responses: count, yes, no, attending } = totals;
  return [
    [count, count === 1 ? copy.replyOne : copy.replyMany, 'replies'],
    [yes, yes === 1 ? copy.yesOne : copy.yesMany, 'attending'],
    [no, no === 1 ? copy.noOne : copy.noMany, 'declined'],
    [attending, attending === 1 ? copy.attendingOne : copy.attendingMany, 'attending'],
  ];
}

/**
 * The share the progress ring shows. In a guest list, part is the parties with a reply and whole is every party. In an
 * open invitation, part is the yes replies and whole is every reply. fraction is part / whole, or 0 without a whole.
 * label describes part and whole in lang.
 */
export function replyProgress({ mode, totals, parties }, lang) {
  const words = UI[lang].overview;
  const [part, whole, label] =
    mode === 'guestList'
      ? [parties.filter((party) => party.reply).length, parties.length, words.partiesReplied]
      : [totals.yes, totals.responses, words.repliesYes];
  return { part, whole, fraction: whole ? part / whole : 0, label: label(part, whole) };
}

/**
 * The newest replies of view, newest first, at most limit of them. A guest-list reply carries its party's name. Each
 * entry is a reply {name, attending, partySize, note, updatedAt}.
 */
export function recentReplies({ mode, parties, responses }, limit = RECENT_REPLIES) {
  const partyReplies =
    mode === 'guestList'
      ? parties.filter((party) => party.reply).map((party) => ({ ...party.reply, name: party.name }))
      : [];
  return [...partyReplies, ...responses]
    .sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')))
    .slice(0, limit);
}
