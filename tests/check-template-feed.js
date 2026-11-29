// Fails when a template lacks a known style or color, a style or color lacks an English or Romanian label, a color
// lacks its swatch in css/styles.css, a filter value of the template feed matches no template of a language, the
// occasion, style and color filters stop combining, or the match count reads wrong in English or Romanian.
// Run: pnpm exec node tests/check-template-feed.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { COLOR_LABELS, STYLE_LABELS, UI } from '../public/js/i18n.js';
import { TEMPLATES, TEMPLATE_COLORS, TEMPLATE_STYLES, matchesFilters, templatesFor } from '../public/js/templates.js';

test('every template has a known style and color', () => {
  const unknown = TEMPLATES.filter((t) => !TEMPLATE_STYLES.includes(t.style) || !TEMPLATE_COLORS.includes(t.color));
  assert.deepEqual(
    unknown.map((t) => `${t.id}: ${t.style}, ${t.color}`),
    [],
  );
});

test('every style and color has a label in English and Romanian and nothing else does', () => {
  for (const lang of ['en', 'ro']) {
    assert.deepEqual(Object.keys(STYLE_LABELS[lang]).sort(), [...TEMPLATE_STYLES].sort(), `${lang} styles`);
    assert.deepEqual(Object.keys(COLOR_LABELS[lang]).sort(), [...TEMPLATE_COLORS].sort(), `${lang} colors`);
  }
});

test('every color filter has its swatch color in css/styles.css', () => {
  const css = readFileSync(new URL('../public/css/styles.css', import.meta.url), 'utf8');
  assert.deepEqual(
    TEMPLATE_COLORS.filter((c) => !css.includes(`[data-value='${c}'] > .feed-swatch {`)),
    [],
  );
});

test('every style and color filter matches at least one template in each language', () => {
  for (const lang of ['en', 'ro']) {
    const catalog = templatesFor(lang);
    const unused = [
      ...TEMPLATE_STYLES.filter((s) => !catalog.some((t) => t.style === s)),
      ...TEMPLATE_COLORS.filter((c) => !catalog.some((t) => t.color === c)),
    ];
    assert.deepEqual(unused, [], lang);
  }
});

test('the occasion, style and color filters combine, and all passes every template', () => {
  const all = { occasion: 'all', style: 'all', color: 'all' };
  assert.equal(TEMPLATES.filter((t) => matchesFilters(t, all)).length, TEMPLATES.length);
  const ids = (filters) => TEMPLATES.filter((t) => matchesFilters(t, { ...all, ...filters })).map((t) => t.id);
  assert.deepEqual(ids({ occasion: 'Wedding', color: 'dark' }), [
    'midnight-garden',
    'velvet-toast',
    'emerald-candelabra',
    'noir-laurel',
    'velvet-roses',
    'gala-chandelier',
  ]);
  assert.deepEqual(ids({ occasion: 'Wedding', style: 'botanical', color: 'blush' }), ['blush-roses']);
  assert.deepEqual(ids({ occasion: 'Brunch', color: 'dark' }), []);
});

test('the match count reads naturally in English and Romanian', () => {
  assert.deepEqual(
    [0, 1, 2, 33].map((n) => UI.en.templateFeed.count(n)),
    ['Showing 0 templates', 'Showing 1 template', 'Showing 2 templates', 'Showing 33 templates'],
  );
  assert.deepEqual(
    [1, 3, 45].map((n) => UI.ro.templateFeed.count(n)),
    ['Se afișează un model', 'Se afișează 3 modele', 'Se afișează 45 de modele'],
  );
});
