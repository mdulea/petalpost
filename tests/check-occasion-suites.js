// The generated directory groups every current occasion by language and links to the existing pages.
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
  assert.doesNotMatch(housewarming, /<iframe\b/);
});
