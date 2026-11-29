// Fails when the rules of the tracker's Overview tab break. Checks: the reply totals of an open invitation count
// replies, yes, no and people attending, and those of a guest list count accepted seats, declined parties and parties
// without a reply with partyTotals, in English and Romanian; the progress ring shows the parties with a reply in a
// guest list and the yes replies in an open invitation, and 0 without replies; the recent replies are the newest five,
// newest first, with each party reply under its party's name; the count spring of stiffness 120 and damping 14 starts
// at its first value, overshoots its target and rounds to the target from its settle time on.
// Run: pnpm exec node tests/check-overview.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { partyTotals } from '../public/js/guest-list.js';
import { COUNT_SPRING, springSettle, springValue } from '../public/js/motion.js';
import { RECENT_REPLIES, recentReplies, replyProgress, replyTotals } from '../public/js/overview.js';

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

test('the progress ring shows replied parties or yes replies', () => {
  assert.deepEqual(replyProgress(guestList, 'en'), {
    part: 2,
    whole: 4,
    fraction: 0.5,
    label: '2 of 4 parties replied',
  });
  assert.deepEqual(replyProgress(open, 'en'), { part: 2, whole: 3, fraction: 2 / 3, label: '2 of 3 said yes' });
  assert.equal(replyProgress(open, 'ro').label, '2 din 3 au confirmat');
  assert.equal(replyProgress({ ...guestList, parties: [guestList.parties[0]] }, 'ro').label, '1 din 1 a răspuns');
  const empty = { mode: 'open', totals: { responses: 0, yes: 0, no: 0, attending: 0 }, parties: undefined };
  assert.deepEqual(replyProgress(empty, 'en'), { part: 0, whole: 0, fraction: 0, label: '0 of 0 said yes' });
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
