import assert from 'node:assert/strict';
import { test } from 'node:test';
import { partyTotals } from '../public/js/guest-list.js';
import { COUNT_SPRING, springSettle, springValue } from '../public/js/motion.js';
import {
  RECENT_REPLIES,
  orderedReplies,
  dashboardStats,
  recentReplies,
  replyBreakdown,
  replyTotals,
} from '../public/js/overview.js';

const at = (minute) => `2026-11-29T12:${String(minute).padStart(2, '0')}:00.000Z`;
const reply = (attending, partySize, minute) => ({ attending, partySize, note: '', updatedAt: at(minute) });

const open = {
  mode: 'open',
  totals: { responses: 3, yes: 2, no: 1, attending: 5 },
  parties: undefined,
  responses: [
    { name: 'Ana', ...reply(true, 2, 1) },
    { name: 'Dan', ...reply(false, 0, 3) },
    { name: 'Mia', ...reply(true, 3, 2) },
  ],
};

const guestList = {
  mode: 'guestList',
  totals: { responses: 1, yes: 1, no: 0, attending: 2 },
  parties: [
    { name: 'Popescu', reply: reply(true, 4, 5) },
    { name: 'Ionescu', reply: reply(false, 0, 4) },
    { name: 'Radu', reply: null },
    { name: 'Stan', reply: null },
  ],
  responses: [{ name: 'Earlier', ...reply(true, 2, 0) }],
};

test('the reply totals follow the tracker rules of each mode', () => {
  assert.deepEqual(replyTotals(open, 'en'), [
    [3, 'replies', 'replies'],
    [2, 'yes', 'attending'],
    [1, 'no', 'declined'],
    [5, 'people attending', 'attending'],
  ]);
  assert.deepEqual(replyTotals(open, 'ro'), [
    [3, 'răspunsuri', 'replies'],
    [2, 'confirmări', 'attending'],
    [1, 'refuz', 'declined'],
    [5, 'persoane confirmate', 'attending'],
  ]);
  const { accepted, declined, pending } = partyTotals(guestList.parties, guestList.responses);
  assert.deepEqual([accepted, declined, pending], [6, 1, 2]);
  assert.deepEqual(replyTotals(guestList, 'en'), [
    [6, 'accepted seats', 'attending'],
    [1, 'declined party', 'declined'],
    [2, 'parties without a reply', 'pending'],
  ]);
  assert.deepEqual(
    replyTotals(guestList, 'ro').map(([n, label]) => [n, label]),
    [
      [6, 'locuri confirmate'],
      [1, 'grup a refuzat'],
      [2, 'grupuri fără răspuns'],
    ],
  );
});

test('the stat cards show attending, declined, and pending parties or replies', () => {
  const brief = (view, lang) =>
    dashboardStats(view, lang).map(({ count, title, sub, kind }) => [count, title, sub, kind]);
  assert.deepEqual(brief(open, 'en'), [
    [5, 'People coming', '', 'attending'],
    [1, 'Reply says no', '', 'declined'],
    [3, 'Replies received', '', 'replies'],
  ]);
  assert.deepEqual(brief(guestList, 'en'), [
    [6, 'People coming', '', 'attending'],
    [1, 'Party declined', '', 'declined'],
    [2, 'Parties without a reply', '', 'pending'],
  ]);
  assert.deepEqual(
    brief(guestList, 'ro').map(([, title]) => title),
    ['Persoane vin', 'Grup a refuzat', 'Grupuri fără răspuns'],
  );
});

test('the breakdown counts parties by answer in a guest list and yes and no replies when open', () => {
  assert.deepEqual(replyBreakdown(guestList, 'en'), {
    total: 4,
    label: 'Parties invited',
    segments: [
      { kind: 'attending', count: 1, label: 'Yes (1)' },
      { kind: 'declined', count: 1, label: 'No (1)' },
      { kind: 'pending', count: 2, label: 'No reply yet (2)' },
    ],
  });
  assert.deepEqual(replyBreakdown(open, 'en'), {
    total: 3,
    label: 'Replies',
    segments: [
      { kind: 'attending', count: 2, label: 'Yes (2)' },
      { kind: 'declined', count: 1, label: 'No (1)' },
    ],
  });
  assert.equal(replyBreakdown(open, 'ro').segments[1].label, 'Nu (1)');
  const empty = {
    mode: 'open',
    totals: { responses: 0, yes: 0, no: 0, attending: 0 },
    parties: undefined,
    responses: [],
  };
  assert.equal(replyBreakdown(empty, 'en').total, 0);
});

test('the recent replies are the newest, newest first, under party names', () => {
  assert.deepEqual(
    recentReplies(open).map(({ name }) => name),
    ['Dan', 'Mia', 'Ana'],
  );
  assert.deepEqual(
    recentReplies(guestList).map(({ name, attending }) => [name, attending]),
    [
      ['Popescu', true],
      ['Ionescu', false],
      ['Earlier', true],
    ],
  );
  const many = { ...open, responses: Array.from({ length: 8 }, (_, i) => ({ name: `G${i}`, ...reply(true, 1, i) })) };
  assert.equal(RECENT_REPLIES, 5);
  assert.deepEqual(
    recentReplies(many).map(({ name }) => name),
    ['G7', 'G6', 'G5', 'G4', 'G3'],
  );
});

test('the count spring overshoots and settles on its target', () => {
  assert.deepEqual(COUNT_SPRING, { stiffness: 120, damping: 14 });
  assert.equal(springValue(0, 24, 0), 0);
  const samples = Array.from({ length: 301 }, (_, i) => springValue(0, 24, i / 200));
  assert.ok(Math.max(...samples) > 24.5, 'the roll passes its target');
  const settle = springSettle(0, 24);
  assert.ok(settle > 0.3 && settle < 1, `settles in ${settle}s`);
  for (let t = settle; t < settle + 2; t += 0.01) assert.equal(Math.round(springValue(0, 24, t)), 24);
  assert.equal(springSettle(5, 5), 0);
});

test('the replies export includes every linked and earlier reply in recent order', () => {
  const responses = Array.from({ length: 6 }, (_, i) => ({ name: String(i), ...reply(true, 1, i + 6) }));
  assert.deepEqual(
    orderedReplies({ ...guestList, responses }).map((r) => r.name),
    ['5', '4', '3', '2', '1', '0', 'Popescu', 'Ionescu'],
  );
});
