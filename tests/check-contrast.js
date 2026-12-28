import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as ctx from '../public/js/templates.js';

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const t of ctx.TEMPLATES) {
  test(`${t.id}: ink, accent and every accent swatch reach 4.5:1 on ${t.colors.bg}`, () => {
    const shown = [
      ['ink', t.colors.ink],
      ['accent', t.colors.accent],
      ...ctx.ACCENTS.map((a) => [`${a.name} accent`, ctx.accentOn(t, a.hex)]),
    ];
    const low = shown
      .map(([name, hex]) => [name, hex, ratio(hex, t.colors.bg)])
      .filter(([, , r]) => r < 4.5)
      .map(([name, hex, r]) => `${name} ${hex} at ${r.toFixed(2)}:1`);
    assert.deepEqual(low, []);
  });
}

const css = ['site', 'studio', 'stationery', 'app']
  .map((name) => readFileSync(new URL(`../public/css/${name}.css`, import.meta.url), 'utf8'))
  .join('\n');
const tokens = Object.fromEntries(
  [...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, hex]) => [name, hex]),
);
const resolveColor = (value) => {
  const token = value.match(/var\(--([a-z0-9-]+)\)/i)?.[1];
  if (token) return tokens[token] ?? null;
  if (/^(?:white|#fff(?:fff)?)$/i.test(value.trim())) return '#ffffff';
  return /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : null;
};

test('core site text and surface pairs reach 4.5:1', () => {
  const pairs = [
    ...['ink', 'muted', 'wine', 'deep'].flatMap((fg) => ['paper', 'rose', '#ffffff'].map((bg) => [fg, bg])),
    ['#ffffff', 'wine'],
    ['#ffffff', 'deep'],
  ];
  const low = pairs
    .map(([fg, bg]) => ({ fg, bg, r: ratio(tokens[fg] ?? fg, tokens[bg] ?? bg) }))
    .filter(({ r }) => r < 4.5)
    .map(({ fg, bg, r }) => `${fg} on ${bg} at ${r.toFixed(2)}:1`);
  assert.deepEqual(low, []);
});

test('every rule that sets a color and a background reaches 4.5:1', () => {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const low = [];
  for (const [, selector, body] of clean.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
    const color = body.match(/(?:^|[;\s])color:\s*([^;]+)/i)?.[1];
    const background = body.match(/background(?:-color)?:\s*([^;]+)/i)?.[1];
    if (!color || !background) continue;
    const fg = resolveColor(color);
    const bg = resolveColor(background);
    if (!fg || !bg) continue;
    const r = ratio(fg, bg);
    if (r < 4.5) low.push(`${selector.trim()}: ${color.trim()} on ${background.trim()} at ${r.toFixed(2)}:1`);
  }
  assert.deepEqual(low, []);
});

test('the selected swatch ring reaches 3:1 on white with and without keyboard focus', () => {
  const selected = css.match(/\.swatch\[aria-pressed='true'\] \{([^}]+)\}/)?.[1];
  const focused = css.match(/\.swatch\[aria-pressed='true'\]:focus-visible \{([^}]+)\}/)?.[1];
  const outline = selected?.match(/outline: \d+px solid ([^;]+)/)?.[1];
  const innerRing = focused?.match(/box-shadow:[^;]+,\s*0 0 0 \d+px ([^;]+)/)?.[1];
  for (const color of [outline, innerRing]) {
    const hex = resolveColor(color ?? '');
    assert.ok(hex && ratio(hex, '#ffffff') >= 3, color);
  }
});
