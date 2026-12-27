// Checks the points that the Share sheet asks the host to look at: sample text nobody changed, dates that have passed
// and sub-events that hold only a name.
// Run: pnpm exec node tests/check-share.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shareChecks } from '../public/js/share-checks.js';

const now = new Date('2027-03-01T10:00:00Z');
const sample = { title: 'Sofia & Luca', date: '2027-06-12', venue: 'Villa Serena', address: '', message: 'Hello' };

test('unchanged sample facts need a look, and other sample wording does not', () => {
  assert.deepEqual(shareChecks({ ...sample }, sample, now), [
    { field: 'title', kind: 'sample', value: 'Sofia & Luca' },
    { field: 'date', kind: 'sample', value: '2027-06-12' },
    { field: 'venue', kind: 'sample', value: 'Villa Serena' },
  ]);
});

test('an invitation with its own facts, or with a fact left empty, needs no look', () => {
  assert.deepEqual(shareChecks({ title: 'Ana & Mihai', date: '2027-09-04', venue: '', address: '' }, sample, now), []);
});

test('a date before today in Bucharest has passed, and today has not', () => {
  const at = (date, when) => shareChecks({ title: 'Ana', date }, sample, when).map(({ kind }) => kind);
  assert.deepEqual(at('2027-02-28', now), ['past']);
  assert.deepEqual(at('2027-03-01', now), []);
  assert.deepEqual(at('2027-03-01', new Date('2027-03-01T22:30:00Z')), ['past']);
});

test('a sub-event needs a look when its date has passed or it holds only a name', () => {
  const subEvents = [
    { name: 'Church', date: '2027-02-01', time: '', venue: '' },
    { name: 'Party', date: '', time: '', venue: '' },
    { name: 'Dinner', date: '', time: '19:00', venue: '' },
    { name: '', date: '', time: '', venue: '' },
  ];
  assert.deepEqual(shareChecks({ title: 'Ana', subEvents }, sample, now), [
    { field: 'subEvents.0.date', kind: 'past', value: '2027-02-01' },
    { field: 'subEvents.1.date', kind: 'missing', value: 'Party' },
  ]);
});
