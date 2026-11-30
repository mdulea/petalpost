// Checks DOM-free guest-list logic: pasted names keep one name per non-empty line, totals count accepted seats,
// declined parties and pending parties, including earlier replies without a party, search with the status
// filter matches normalized names and link or reply state, and the sub-event filter matches the invited parties.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizePartySearch, parsePartyNames, partyMatches, partyTotals } from '../public/js/guest-list.js';

test('pasted names keep their order, duplicates and punctuation and skip blank lines', () => {
  assert.deepEqual(parsePartyNames(' Ana, Jr. \r\n \r\nAna, Jr.\n\t\n Ștefan\rDana '), [
    'Ana, Jr.',
    'Ana, Jr.',
    'Ștefan',
    'Dana',
  ]);
});

test('totals sum accepted seats, declined parties and parties without a reply', () => {
  const parties = [
    { name: 'Ana', reply: { attending: true, partySize: 3 } },
    { name: 'Dan', reply: { attending: true, partySize: 2 } },
    { name: 'Mia', reply: { attending: false, partySize: 0 } },
    { name: 'Radu', reply: null },
  ];
  assert.deepEqual(partyTotals(parties), { accepted: 5, declined: 1, pending: 1 });
  const unattached = [
    { name: 'Sam', attending: true, partySize: 2 },
    { name: 'Lee', attending: false, partySize: 0 },
  ];
  assert.deepEqual(partyTotals(parties, unattached), { accepted: 7, declined: 2, pending: 1 });
});

test('search and status filter match normalized party names and reply state', () => {
  const replied = { name: 'Ștefan Popescu', reply: { attending: true, partySize: 2 } };
  const declined = { name: 'Mia', reply: { attending: false, partySize: 0 } };
  const pending = { name: 'Ana Ionescu', reply: null };
  const opened = { ...pending, firstOpenedAt: '2026-11-26T12:00:00.000Z' };
  const query = normalizePartySearch('  ștefan ');
  assert.deepEqual(
    [
      partyMatches(replied, query, 'all'),
      partyMatches(replied, query, 'attending'),
      partyMatches(replied, query, 'declined'),
      partyMatches(replied, query, 'pending'),
      partyMatches(declined, '', 'declined'),
      partyMatches(declined, '', 'attending'),
      partyMatches(pending, query, 'all'),
      partyMatches(pending, '', 'pending'),
      partyMatches(pending, '', 'attending'),
      partyMatches(pending, '', 'declined'),
      partyMatches(pending, '', 'notOpened'),
      partyMatches(pending, '', 'opened'),
      partyMatches(opened, 'ana', 'opened'),
      partyMatches(opened, 'ana', 'pending'),
      partyMatches(opened, 'stefan', 'opened'),
    ],
    [true, true, false, false, true, false, false, true, false, false, true, false, true, true, false],
  );
});

test('the sub-event filter matches the parties invited to that sub-event', () => {
  const both = { name: 'Ana', reply: null, subEvents: ['church', 'party'] };
  const party = { name: 'Ion', reply: null, subEvents: ['party'] };
  assert.deepEqual(
    [
      partyMatches(both, '', 'all', 'church'),
      partyMatches(party, '', 'all', 'church'),
      partyMatches(party, '', 'all', 'party'),
      partyMatches(party, '', 'all', 'all'),
      partyMatches(party, '', 'attending', 'party'),
    ],
    [true, false, true, true, false],
  );
});
