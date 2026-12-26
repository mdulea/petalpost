// Fails when registry links or the confirmation pass break. Checks: the editor actions on registry links, which cut
// each field to its limit, stop at 10 and leave a record without links unchanged; readPublished, which refuses
// malformed links and addresses that are not https, unless the draft flag allows unfinished addresses; the guest
// registry, which keeps only https links; publishing through the API, which refuses an http address, 11 links and a
// note over 140 characters, while the draft store keeps an unfinished address; the pass summary of open-mode and
// sub-event replies with seats and menu counts, in English and Romanian.
// Each API test uses fresh random ids in the shared migrated in-memory PGlite database of tests/api-setup.js.
// Run: pnpm exec node tests/check-registry.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addRegistryLink,
  guestRegistry,
  invalidRegistryLink,
  isHttpsUrl,
  makeInviteData,
  MAX_REGISTRY_LINKS,
  readPublished,
  REGISTRY_LIMITS,
  removeRegistryLink,
  resetWording,
  updateRegistryLink,
} from '../public/js/invite.js';
import { passSummary } from '../public/js/reply-format.js';
import { newId } from '../public/js/rsvp.js';
import { getTemplate } from '../public/js/templates.js';
import { host, setup } from './api-setup.js';

const shop = { title: 'Home goods', url: 'https://shop.example/list/42', note: 'Anything from the kitchen list.' };
const fund = { title: 'Honeymoon', url: 'https://fund.example', note: '' };
const wedding = (registry, extra = {}, lang = 'en') => ({
  t: 'wedding',
  d: makeInviteData(getTemplate('wedding', lang), { title: 'Ana & Mihai', registry, ...extra }, lang),
});

test('isHttpsUrl takes only absolute https addresses with a host', () => {
  for (const url of ['https://shop.example', 'HTTPS://shop.example/a?b=1#c', 'https://shop.example:8443/x']) {
    assert.equal(isHttpsUrl(url), true, url);
  }
  for (const url of [
    'http://shop.example',
    'javascript:alert(1)',
    'https://',
    'https:///path',
    'https://shop.example/a b',
    ' https://shop.example',
    'shop.example',
    '',
    null,
  ]) {
    assert.equal(isHttpsUrl(url), false, String(url));
  }
});

test('the editor adds, changes and removes registry links, cuts each field and stops at 10', () => {
  const state = wedding(undefined);
  assert.equal(Object.hasOwn(state.d, 'registry'), false);
  assert.equal(addRegistryLink(state), true);
  assert.deepEqual(state.d.registry, [{ title: '', url: '', note: '' }]);
  assert.equal(invalidRegistryLink(state.d), 0);
  assert.equal(updateRegistryLink(state, 0, 'url', 'htt'), true);
  assert.equal(state.d.registry[0].url, 'htt');
  assert.equal(updateRegistryLink(state, 0, 'note', 'n'.repeat(200)), true);
  assert.equal(state.d.registry[0].note.length, REGISTRY_LIMITS.note);
  assert.equal(updateRegistryLink(state, 0, 'price', '5'), false);
  assert.equal(updateRegistryLink(state, 1, 'title', 'x'), false);
  updateRegistryLink(state, 0, 'url', shop.url);
  assert.equal(invalidRegistryLink(state.d), -1);
  while (addRegistryLink(state));
  assert.equal(state.d.registry.length, MAX_REGISTRY_LINKS);
  assert.equal(removeRegistryLink(state, 0), true);
  assert.equal(state.d.registry.length, MAX_REGISTRY_LINKS - 1);
  resetWording(state);
  assert.equal(Object.hasOwn(state.d, 'registry'), true);
  const extra = makeInviteData(getTemplate('wedding'), { registry: Array(12).fill(shop) });
  assert.equal(extra.registry.length, MAX_REGISTRY_LINKS);
});

test('readPublished keeps valid links and refuses malformed ones and addresses that are not https', () => {
  const record = wedding([shop, fund]);
  assert.deepEqual(readPublished(record)?.d.registry, [shop, fund]);
  assert.equal(Object.hasOwn(readPublished(wedding(undefined)).d, 'registry'), false);
  const empty = wedding(undefined);
  assert.equal(Object.hasOwn(readPublished({ ...empty, d: { ...empty.d, registry: [] } }).d, 'registry'), false);
  const unfinished = { ...record, d: { ...record.d, registry: [{ ...shop, url: 'shop.example' }] } };
  assert.equal(readPublished(unfinished), null);
  assert.deepEqual(readPublished(unfinished, { draft: true })?.d.registry, [{ ...shop, url: 'shop.example' }]);
  for (const registry of [
    Array(MAX_REGISTRY_LINKS + 1).fill(shop),
    [{ ...shop, url: 'http://shop.example' }],
    [{ ...shop, url: 'javascript:alert(1)' }],
    [{ ...shop, note: 'x'.repeat(REGISTRY_LIMITS.note + 1) }],
    [{ ...shop, title: 'x'.repeat(REGISTRY_LIMITS.title + 1) }],
    [{ ...shop, amount: 100 }],
    [{ title: shop.title, url: shop.url }],
    [{ ...shop, note: 3 }],
    'https://shop.example',
  ]) {
    assert.equal(readPublished({ ...record, d: { ...record.d, registry } }), null, JSON.stringify(registry));
  }
});

test('guests see only the registry links with an https address', () => {
  const { d } = wedding([shop, { ...fund, url: 'javascript:alert(1)' }, { ...fund, url: 'http://fund.example' }, fund]);
  assert.deepEqual(guestRegistry(d), [shop, fund]);
  assert.deepEqual(guestRegistry(wedding(undefined).d), []);
});

test('publishing refuses addresses that are not https, 11 links and a long note, and a draft keeps an unfinished address', async () => {
  const { client } = await setup();
  const browser = client();
  for (const registry of [
    [{ ...shop, url: 'http://shop.example' }],
    Array(MAX_REGISTRY_LINKS + 1).fill(shop),
    [{ ...shop, note: 'x'.repeat(REGISTRY_LIMITS.note + 1) }],
  ]) {
    const record = wedding(undefined);
    const result = await browser.publish(host(), { ...record, d: { ...record.d, registry } });
    assert.equal(result.status, 400, JSON.stringify(registry).slice(0, 80));
  }
  const cred = host();
  const published = wedding(Array(MAX_REGISTRY_LINKS).fill(shop));
  assert.equal((await browser.publish(cred, published)).status, 201);
  assert.deepEqual((await client(newId()).loadEvent(cred.id)).data.d.registry, published.d.registry);
  const draftId = newId();
  const draft = wedding([{ ...shop, url: 'shop.exa' }]);
  assert.equal((await browser.saveDraft(draftId, draft)).status, 200);
  assert.deepEqual((await browser.loadDraft(draftId)).data.d.registry, draft.d.registry);
});

test('the pass shows the event, the guest, each sub-event answer, the seats and the menu counts', () => {
  const { d } = wedding(undefined, {
    eyebrow: 'The wedding of',
    date: '2027-06-12',
    time: '17:00',
    venue: 'Grădina Botanică',
    subEvents: [
      { id: 'church', name: 'Church', date: '', time: '', venue: '' },
      { id: 'party', name: 'Party', date: '', time: '', venue: '' },
    ],
    menu: [
      { id: 'std', name: 'standard' },
      { id: 'veg', name: 'vegetarian' },
    ],
  });
  const reply = {
    name: 'Sam',
    attending: true,
    partySize: 3,
    answers: { church: { attending: false, partySize: 0 }, party: { attending: true, partySize: 3 } },
    meals: { std: 2, veg: 1 },
  };
  assert.deepEqual(passSummary(d, reply, 'Familia Popescu', 'en'), {
    eyebrow: 'The wedding of',
    title: 'Ana & Mihai',
    when: 'Saturday, June 12, 2027 at 5:00 PM',
    where: 'Grădina Botanică',
    name: 'Familia Popescu',
    lines: ['Church: No', 'Party: Yes, 3 people', 'Seats: 3', 'Menu: 2 standard, 1 vegetarian'],
  });
  const ro = wedding(undefined, { date: '2027-06-12', time: '' }, 'ro').d;
  const declined = passSummary(ro, { name: 'Ana', attending: false, partySize: 0 }, 'Ana', 'ro');
  assert.deepEqual([declined.when, declined.lines], ['sâmbătă, 12 iunie 2027', ['Nu particip']]);
  const open = passSummary(ro, { name: 'Ana', attending: true, partySize: 2 }, 'Ana', 'ro');
  assert.deepEqual(open.lines, ['Particip', 'Locuri: 2']);
});
