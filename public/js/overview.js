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
 * The stat cards of the Overview, from desktop screen 13, as {count, title, sub, kind} entries: the people coming, the
 * answers with no, and in a guest list the parties without a reply or in an open invitation the replies. kind is
 * attending, declined, pending or replies. The tracker adds the days left before the event.
 */
export function dashboardStats({ mode, totals, parties, responses }, lang) {
  const words = UI[lang].overview;
  if (mode === 'guestList') {
    const { accepted, declined, pending } = partyTotals(parties, responses);
    return [
      { count: accepted, title: words.peopleComing(accepted), sub: '', kind: 'attending' },
      { count: declined, title: words.partiesDeclined(declined), sub: '', kind: 'declined' },
      { count: pending, title: words.partiesPending(pending), sub: '', kind: 'pending' },
    ];
  }
  return [
    { count: totals.attending, title: words.peopleComing(totals.attending), sub: '', kind: 'attending' },
    { count: totals.no, title: words.noReplies(totals.no), sub: '', kind: 'declined' },
    { count: totals.responses, title: words.replies(totals.responses), sub: '', kind: 'replies' },
  ];
}

/**
 * The RSVP breakdown donut: total, its label, and one {kind, count, label} segment for each answer, in the order the
 * donut draws them clockwise from the top. A guest list counts parties: those who accept, decline or have not
 * replied, with the earlier replies without a party among them. An open invitation counts its yes and no replies.
 */
export function replyBreakdown({ mode, totals, parties, responses }, lang) {
  const words = UI[lang].overview;
  if (mode === 'guestList') {
    const replies = [...parties.map((party) => party.reply).filter(Boolean), ...responses];
    const yes = replies.filter((reply) => reply.attending).length;
    const pending = parties.filter((party) => !party.reply).length;
    const total = replies.length + pending;
    return {
      total,
      label: words.totalInvited,
      segments: [
        { kind: 'attending', count: yes, label: words.legendAttending(yes) },
        { kind: 'declined', count: replies.length - yes, label: words.legendDeclined(replies.length - yes) },
        { kind: 'pending', count: pending, label: words.legendPending(pending) },
      ],
    };
  }
  return {
    total: totals.responses,
    label: words.totalReplies,
    segments: [
      { kind: 'attending', count: totals.yes, label: words.legendAttending(totals.yes) },
      { kind: 'declined', count: totals.no, label: words.legendDeclined(totals.no) },
    ],
  };
}

/**
 * The newest replies of view, newest first, at most RECENT_REPLIES of them. A guest-list reply carries its party's
 * name. Each entry is a reply {name, attending, partySize, note, updatedAt}.
 */
export function recentReplies({ mode, parties, responses }) {
  const partyReplies =
    mode === 'guestList'
      ? parties.filter((party) => party.reply).map((party) => ({ ...party.reply, name: party.name }))
      : [];
  return [...partyReplies, ...responses]
    .sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')))
    .slice(0, RECENT_REPLIES);
}
