import { partyTotals } from './guest-list.js';
import { UI } from './i18n.js';

export const RECENT_REPLIES = 5;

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

export function recentReplies({ mode, parties, responses }) {
  const partyReplies =
    mode === 'guestList'
      ? parties.filter((party) => party.reply).map((party) => ({ ...party.reply, name: party.name }))
      : [];
  return [...partyReplies, ...responses]
    .sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')))
    .slice(0, RECENT_REPLIES);
}
