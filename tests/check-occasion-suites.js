// The generated directory groups every current occasion by language and links to the existing pages. Each directory
// card has its botanical artwork, its plural name, tag and line, and Explore designs, as on desktop screen 02.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generatePages } from '../scripts/pages.js';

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

test('Each directory card has artwork, a plural name, a tag, a line and Explore designs', async () => {
  const pages = await generatePages();
  for (const [file, explore, first] of [
    ['public/occasions.html', 'Explore designs', 'Weddings'],
    ['public/ro/ocazii.html', 'Vezi modelele', 'Nunți'],
  ]) {
    const cards = [...pages.get(file).matchAll(/<a\s+class="occasion-directory-card[\s\S]*?<\/a\s*>/g)].map(
      ([card]) => card,
    );
    assert.equal(cards.length, file.includes('/ro/') ? 9 : 6, file);
    for (const card of cards) {
      assert.match(card, /class="occasion-directory-art">\s*<svg[^>]*viewBox="0 0 330 220"/, file);
      assert.match(card, /class="occasion-directory-thumb"/, file);
      assert.match(card, /<span class="occasion-directory-tag">[^<]+<\/span\s*>/, file);
      assert.match(card, /<p class="occasion-directory-line">[^<]+<\/p\s*>/, file);
      assert.match(card, new RegExp(`class="occasion-directory-go"\\s*>\\s*${explore}`), file);
    }
    assert.match(cards[0], new RegExp(`<h2>\\s*${first}\\s*</h2>`), file);
  }
});

test('Occasion pages show their suite and the localized variants reuse the matching layout', async () => {
  const pages = await generatePages();
  const examples = {
    'wedding-invitations.html': 'wedding',
    'birthday-invitations.html': 'birthday',
    'baby-shower-invitations.html': 'baby-shower',
    'brunch-invitations.html': 'brunch',
    'graduation-invitations.html': 'graduation',
    'housewarming-invitations.html': 'housewarming',
    'ro/invitatii-zi-de-nastere.html': 'birthday',
    'ro/invitatii-mot.html': 'birthday',
    'ro/invitatii-botez.html': 'baby-shower',
    'ro/invitatii-cununie.html': 'wedding',
  };
  for (const [file, suite] of Object.entries(examples)) {
    const html = pages.get(`public/${file}`);
    assert.match(html, new RegExp(`class="occasion-suite occasion-suite--${suite}"`), file);
    assert.match(html, /data-occasion-template=/, file);
  }
  assert.match(pages.get('public/birthday-invitations.html'), /class="occasion-timeline"[\s\S]*Cake and candles/);
  assert.match(pages.get('public/brunch-invitations.html'), /class="occasion-menu"[\s\S]*Vegetarian/);
  const housewarming = pages.get('public/housewarming-invitations.html');
  assert.match(housewarming, /href="https:\/\/www\.google\.com\/maps\/dir\//);
  assert.match(housewarming, /class="occasion-registry"/);
  assert.match(housewarming, /href="https:\/\/www\.myregistry\.com\/us\/en\/create\/housewarming-registry\//);
  assert.match(housewarming, /href="https:\/\/www\.giftster\.com\/welcome\//);
  assert.doesNotMatch(housewarming, /<iframe\b/);
  for (const file of ['public/baby-shower-invitations.html', 'public/ro/invitatii-botez.html']) {
    assert.match(pages.get(file), /class="occasion-example occasion-example--floral"/);
    assert.equal([...pages.get(file).matchAll(/class="occasion-floral-detail"/g)].length, 2);
  }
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
