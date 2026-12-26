// The generated directory groups every current occasion by language and links to the existing pages. Each directory
// card has its artwork, its plural name and its line, and each occasion page has an example invitation.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { templatesFor } from '../public/js/templates.js';
import { OCCASIONS_BY_LANG, generatePages } from '../scripts/pages.js';

test('Both occasion directories link to each occasion in their language', async () => {
  const pages = await generatePages();
  const directories = [
    [
      'public/occasions.html',
      [
        '/wedding-invitations.html',
        '/birthday-invitations.html',
        '/baby-shower-invitations.html',
        '/brunch-invitations.html',
        '/graduation-invitations.html',
        '/housewarming-invitations.html',
      ],
    ],
    [
      'public/ro/ocazii.html',
      [
        '/ro/invitatii-nunta.html',
        '/ro/invitatii-zi-de-nastere.html',
        '/ro/invitatii-baby-shower.html',
        '/ro/invitatii-brunch.html',
        '/ro/invitatii-absolvire.html',
        '/ro/invitatii-casa-noua.html',
        '/ro/invitatii-cununie.html',
        '/ro/invitatii-botez.html',
        '/ro/invitatii-mot.html',
      ],
    ],
  ];
  for (const [file, expected] of directories) {
    const main = pages.get(String(file))?.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    assert.ok(main, file + ' has a directory');
    assert.deepEqual(
      [...main.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((match) => match[1]),
      expected,
    );
  }
});

test('Each directory card has artwork, a plural name and a line', async () => {
  const pages = await generatePages();
  for (const [file, first, count] of [
    ['public/occasions.html', 'Weddings', 6],
    ['public/ro/ocazii.html', 'Nunți', 9],
  ]) {
    const main = pages.get(String(file)).match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
    const cards = [...main.matchAll(/<a\b[\s\S]*?<\/a\s*>/g)].map(([card]) => card);
    assert.equal(cards.length, count, String(file));
    for (const card of cards) {
      const words = card
        .replace(/<[^>]*>/g, '\n')
        .split('\n')
        .filter((line) => line.trim() && line.trim() !== '>');
      assert.ok(words.length >= 2, card);
    }
    assert.ok(cards[0].includes(first), String(file));
  }
});

test('Each occasion page shows its first template as an example that plays the opening', async () => {
  const pages = await generatePages();
  for (const lang of ['en', 'ro']) {
    for (const [category, { file }] of Object.entries(OCCASIONS_BY_LANG[lang])) {
      const example = pages.get(`public/${file}`).match(/<div class="example">[\s\S]*?class="exampleDetails"/)?.[0];
      const [first] = templatesFor(lang).filter((template) => template.category === category);
      assert.match(example ?? '', new RegExp(`data-act="sample"\\s+data-value="${first.id}"`), file);
    }
  }
});

test('Occasion pages show the part that their hosts ask about most', async () => {
  const pages = await generatePages();
  assert.match(pages.get('public/birthday-invitations.html'), /Sample party schedule[\s\S]*Cake and candles/);
  assert.match(pages.get('public/brunch-invitations.html'), /Sample brunch menu[\s\S]*Vegetarian/);
  assert.match(pages.get('public/ro/invitatii-botez.html'), /Mesajul gazdelor/);
  const housewarming = pages.get('public/housewarming-invitations.html');
  assert.match(housewarming, /href="https:\/\/www\.google\.com\/maps\/dir\//);
  assert.match(housewarming, /href="https:\/\/www\.myregistry\.com\/us\/en\/create\/housewarming-registry\//);
  assert.match(housewarming, /href="https:\/\/www\.giftster\.com\/welcome\//);
  assert.doesNotMatch(housewarming, /<iframe\b/);
});

test('Adding an occasion suite updates the existing occasion page date', async () => {
  const pages = await generatePages({
    now: new Date('2026-12-02T00:00:00Z'),
    ledger: { 'birthday-invitations.html': { lastmod: '2026-11-29', fingerprint: 'c7ebbde56d208bd2' } },
  });
  assert.match(
    pages.get('public/sitemap.xml'),
    /<loc>https:\/\/www\.petalpost\.ro\/birthday-invitations\.html<\/loc><lastmod>2026-12-02<\/lastmod>/,
  );
});
