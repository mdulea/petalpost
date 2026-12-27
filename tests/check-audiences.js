import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AUDIENCES, audienceParties } from '../public/js/audiences.js';

const links = (id) => ({ personal: `https://example.test/e/abc#p=${id}.s`, preview: async () => '' });
const parties = [
  { id: 'a', name: 'Popescu', lang: 'en', reply: { attending: true, partySize: 2 }, links: links('a') },
  { id: 'b', name: 'Ionescu', lang: 'ro', reply: { attending: false, partySize: 0 }, links: links('b') },
  { id: 'c', name: 'Radu', lang: 'en', reply: null, links: links('c') },
  { id: 'd', name: 'Stan', lang: 'en', reply: null, revoked: true, links: null },
  { id: 'e', name: 'Dima', lang: 'en', reply: null, links: null },
];
const names = (audience) => audienceParties(parties, audience).map((party) => party.name);

test('each audience holds the parties with a personal link that match it', () => {
  assert.deepEqual(AUDIENCES, ['everyone', 'attending', 'noReply']);
  assert.deepEqual(names('everyone'), ['Popescu', 'Ionescu', 'Radu']);
  assert.deepEqual(names('attending'), ['Popescu']);
  assert.deepEqual(names('noReply'), ['Radu']);
});
