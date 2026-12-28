import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../scripts/build.js';
import { startServer } from '../scripts/server.js';
import { CATEGORY_LABELS, ROUTE_PAIRS, alternatesFor, canonicalPath, fileLang } from '../public/js/i18n.js';
import { EDITABLE, WORDING_FIELDS } from '../public/js/invite.js';
import { TEMPLATES, categoriesFor, linkPreviewPath } from '../public/js/templates.js';
import { SECTIONS } from '../public/js/tracker/sections.js';
import { OCCASIONS } from '../scripts/occasions.js';
import { OCCASIONS_RO } from '../scripts/occasions-ro.js';
import {
  OCCASIONS_BY_LANG,
  ORIGIN,
  breadcrumb,
  contentFingerprint,
  nextLedger,
  generatePages,
  structuredData,
} from '../scripts/pages.js';

const read = (file) => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');
const attr = (html, pattern) => (html.match(pattern) || [])[1];

const allHtmlFiles = [
  ...readdirSync(new URL('../public/', import.meta.url)).filter((file) => file.endsWith('.html')),
  ...readdirSync(new URL('../public/ro', import.meta.url))
    .filter((file) => file.endsWith('.html'))
    .map((file) => `ro/${file}`),
];

const pages = allHtmlFiles
  .map((file) => ({ file, html: read(file) }))
  .filter(({ html }) => /<meta name="robots" content="index/.test(html));
const canonicals = pages.map(({ html }) => attr(html, /<link rel="canonical" href="([^"]+)"/));
const sitemapLine = attr(read('robots.txt'), /^Sitemap: (\S+)$/m);
const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc);

const parseAlternates = (html) =>
  [...html.matchAll(/<link\b[^>]*\brel="alternate"[^>]*>/g)].map((tag) => ({
    hreflang: attr(tag[0], /\bhreflang="([^"]+)"/),
    href: attr(tag[0], /\bhref="([^"]+)"/),
  }));

for (const { file, html } of pages) {
  test(`${file} has matching html lang, canonical URL, hreflang alternates, Open Graph URL and image, and favicon`, () => {
    assert.equal(attr(html, /<html lang="([^"]+)"/), fileLang(file));
    const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/);
    const ogUrl = attr(html, /<meta property="og:url" content="([^"]+)"/);
    const ogImage = attr(html, /<meta property="og:image" content="([^"]+)"/);
    assert.ok(canonical && ogUrl && ogImage, 'missing canonical, og:url or og:image');
    assert.equal(new URL(canonical).pathname, canonicalPath(file));
    assert.equal(ogUrl, canonical);
    assert.deepEqual(parseAlternates(html), alternatesFor(file, ORIGIN));
    assert.ok(
      existsSync(new URL(`../public${new URL(ogImage).pathname}`, import.meta.url)),
      `og:image ${ogImage} has no file`,
    );
    const icon = attr(html, /<link rel="icon" href="([^"]+)"/);
    const iconPath = icon ? new URL(icon, `http://site/${file}`).pathname.slice(1) : '';
    assert.ok(icon && existsSync(new URL(`../public/${iconPath}`, import.meta.url)), 'missing favicon link or file');
  });
}

test('RSVP shortcut destinations accept programmatic focus without adding a Tab stop', () => {
  for (const file of ['editor.html', 'ro/editor.html']) {
    const html = read(file);
    for (const id of ['rsvpForm', 'replySaved', 'replyWithdrawn']) {
      assert.match(html, new RegExp(`<[^>]+id="${id}"[^>]*tabindex="-1"`), `${file} #${id}`);
    }
  }
});

test('every hreflang alternate points to an indexed page with a reciprocal link back', () => {
  const byUrl = new Map(
    pages.map(({ file, html }) => [attr(html, /<link rel="canonical" href="([^"]+)"/), { file, html }]),
  );
  for (const { file, html } of pages) {
    const selfUrl = attr(html, /<link rel="canonical" href="([^"]+)"/);
    for (const { hreflang, href } of parseAlternates(html)) {
      const target = byUrl.get(href);
      assert.ok(target, `${file} hreflang=${hreflang} points to unknown page ${href}`);
      const backLinks = parseAlternates(target.html).map((a) => a.href);
      assert.ok(backLinks.includes(selfUrl), `${target.file} lacks reciprocal hreflang back to ${selfUrl}`);
    }
  }
});

test('robots.txt names the sitemap', () => assert.ok(sitemapLine));

test('sitemap.xml lists exactly the indexed pages', () => assert.deepEqual([...locs].sort(), [...canonicals].sort()));

const page = (main, footer) =>
  `<html><head><template data-start="hreflang"></template><link rel="alternate" /><template data-end="hreflang"></template></head><body><main>${main}</main>
<template data-start="footer"></template><footer>${footer}</footer><template data-end="footer"></template></body></html>`;

test('a change inside a generated region or in whitespace keeps the content fingerprint', () => {
  const base = contentFingerprint(page('<p>Hello</p>', '<a href="/about.html">About</a>'));
  assert.equal(contentFingerprint(page('<p>Hello</p>', '<a href="/about.html">About</a><a href="/ro/">RO</a>')), base);
  assert.equal(contentFingerprint(page('<p>\n  Hello\n</p>', '<a href="/about.html">About</a>')), base);
  assert.notEqual(contentFingerprint(page('<p>Hello, guests</p>', '<a href="/about.html">About</a>')), base);
  const preloads =
    '<template data-start="preloads"></template><link rel="preload" /><template data-end="preloads"></template>';
  assert.equal(contentFingerprint(`${preloads}${page('<p>Hello</p>', '<a href="/about.html">About</a>')}`), base);
});

test('nextLedger keeps an unchanged date, dates a changed or new page today and drops a removed page', () => {
  const ledger = {
    'about.html': { lastmod: '2026-01-02', fingerprint: 'a' },
    'terms.html': { lastmod: '2026-01-03', fingerprint: 't' },
    'gone.html': { lastmod: '2026-01-04', fingerprint: 'g' },
  };
  const fingerprints = new Map([
    ['terms.html', 't2'],
    ['about.html', 'a'],
    ['new.html', 'n'],
  ]);
  assert.deepEqual(nextLedger(fingerprints, ledger, '2026-05-06'), {
    'about.html': { lastmod: '2026-01-02', fingerprint: 'a' },
    'new.html': { lastmod: '2026-05-06', fingerprint: 'n' },
    'terms.html': { lastmod: '2026-05-06', fingerprint: 't2' },
  });
});

test('pnpm pages dates a changed page with the UTC date and keeps the stored date of an unchanged page', async () => {
  const stored = JSON.parse(readFileSync(new URL('../scripts/lastmod.json', import.meta.url), 'utf8'));
  const ledger = { ...stored, 'about.html': { lastmod: '2026-01-02', fingerprint: 'stale' } };
  const tz = process.env.TZ;
  process.env.TZ = 'Pacific/Kiritimati';
  try {
    const output = await generatePages({ now: new Date('2026-05-06T10:30:00Z'), ledger });
    const next = JSON.parse(output.get('scripts/lastmod.json'));
    assert.deepEqual(next, { ...stored, 'about.html': { ...stored['about.html'], lastmod: '2026-05-06' } });
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});

test('every sitemap.xml URL has a lastmod date that is not in the future', () => {
  const urls = [...read('sitemap.xml').matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, url]) => url);
  const invalid = urls.filter((url) => {
    const lastmod = attr(url, /<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/);
    return !lastmod || Number.isNaN(Date.parse(lastmod)) || Date.parse(lastmod) > Date.now();
  });
  assert.deepEqual(invalid, []);
});

test('every indexed page has an og:title equal to its title and an og:description equal to its description', () => {
  const copies = {
    'og:title': [/<meta\s+property="og:title"\s+content="([^"]+)"/, /<title>([^<]+)<\/title>/],
    'og:description': [
      /<meta\s+property="og:description"\s+content="([^"]+)"/,
      /<meta\s+name="description"\s+content="([^"]+)"/,
    ],
  };
  const mismatched = pages.flatMap(({ file, html }) =>
    Object.entries(copies)
      .map(([name, [copy, source]]) => [name, attr(html, copy), attr(html, source)])
      .filter(([, copy, source]) => !copy || copy !== source)
      .map(([name]) => `${file}: ${name}`),
  );
  assert.deepEqual(mismatched, []);
});

test('indexed pages have distinct titles and descriptions and one h1 each', () => {
  const titles = pages.map(({ html }) => attr(html, /<title>([^<]+)<\/title>/));
  const descriptions = pages.map(({ html }) => attr(html, /<meta\s+name="description"\s+content="([^"]+)"/));
  assert.equal(new Set(titles).size, pages.length, `titles: ${titles}`);
  assert.equal(new Set(descriptions.filter(Boolean)).size, pages.length, 'a description is missing or repeated');
  assert.deepEqual(
    pages.filter(({ html }) => (html.match(/<h1\b/g) || []).length !== 1).map(({ file }) => file),
    [],
  );
});

test('no page links to index.html or /ro/index.html', () => {
  assert.deepEqual(
    allHtmlFiles.filter((file) => /href="(?:\/|\/ro\/)?index\.html/.test(read(file))),
    [],
  );
});

test('every indexed page but the home pages is linked from at least two other indexed pages', () => {
  const resolveTarget = (fromFile, href) => {
    if (!href || /^[a-z]+:/i.test(href) || href.startsWith('#')) return null;
    const pathname = new URL(href, `http://site/${fromFile}`).pathname;
    if (pathname.endsWith('/')) return `${pathname.slice(1)}index.html`;
    return pathname.slice(1);
  };
  const linkedFrom = (target) =>
    pages.filter(({ file, html }) => {
      if (file === target) return false;
      const hrefs = [...html.matchAll(/<a\b[^>]*\bhref="([^"#?]*)/g)].map(([, href]) => resolveTarget(file, href));
      return hrefs.includes(target);
    }).length;
  assert.deepEqual(
    pages
      .filter(({ file }) => file !== 'index.html' && file !== 'ro/index.html')
      .filter(({ file }) => linkedFrom(file) < 2)
      .map(({ file }) => file),
    [],
  );
});

test("every full Romanian footer's Guides list links to every Romanian guide", () => {
  const guides = [
    '/ro/text-invitatii.html',
    '/ro/cand-sa-trimiti-invitatiile.html',
    '/ro/invitatii-digitale-sau-tiparite.html',
  ];
  const missing = allHtmlFiles
    .filter((file) => fileLang(file) === 'ro' && file !== 'ro/editor.html' && !read(file).includes('"shortFooter"'))
    .flatMap((file) => {
      const group = attr(read(file), /<footer[\s\S]*?<h2>Ghiduri<\/h2>([\s\S]*?)<\/div>/) ?? '';
      return guides.filter((href) => !group.includes(`href="${href}"`)).map((href) => `${file}: ${href}`);
    });
  assert.deepEqual(missing, []);
});

test('every English and Romanian occasion has page text and all page text names an occasion', () => {
  assert.deepEqual(Object.keys(OCCASIONS).sort(), [...categoriesFor('en')].sort());
  assert.deepEqual(Object.keys(OCCASIONS_RO).sort(), [...categoriesFor('ro')].sort());
});

test("each language's category labels name exactly that language's categories", () => {
  for (const lang of ['en', 'ro']) {
    assert.deepEqual(Object.keys(CATEGORY_LABELS[lang]).sort(), [...categoriesFor(lang)].sort(), lang);
  }
});

test("the pages that pnpm pages generates in full are each language's occasion pages", () => {
  for (const [lang, occasions] of Object.entries(OCCASIONS_BY_LANG)) {
    assert.deepEqual(
      allHtmlFiles.filter((file) => fileLang(file) === lang && /class="prose occasionGuide"/.test(read(file))).sort(),
      Object.values(occasions)
        .map((o) => o.file)
        .sort(),
      lang,
    );
  }
});

const lists = (html) =>
  [...html.matchAll(/<ul\b[^>]*>([\s\S]*?)<\/ul>/g)].map(([, body]) =>
    [...body.matchAll(/<li\b[^>]*>\s*([\s\S]*?)<\/li>/g)].map(([, item]) => item),
  );

test('each English and Romanian occasion page has exactly one list, all of it, in the bold-label format', () => {
  for (const occasions of Object.values(OCCASIONS_BY_LANG)) {
    for (const { file } of Object.values(occasions)) {
      const labelled = lists(read(file)).filter((items) => items.some((item) => item.startsWith('<strong>')));
      assert.equal(labelled.length, 1, file);
      assert.ok(
        labelled[0].every((item) => item.startsWith('<strong>')),
        `${file} mixes bold-label and plain items in one list`,
      );
    }
  }
});

test('index.html and ro/index.html say "No account" once, in the hero facts, and ro/index.html keeps it in its descriptions', () => {
  for (const [file, phrase] of [
    ['index.html', 'no account'],
    ['ro/index.html', 'fără cont'],
  ]) {
    const html = read(file);
    const body = html.slice(html.indexOf('<body'));
    assert.equal(body.toLowerCase().split(phrase).length - 1, 1, file);
    assert.ok(
      attr(body, /<div class="facts">([\s\S]*?)<\/div>/)
        .toLowerCase()
        .includes(phrase),
      file,
    );
  }

  assert.match(attr(read('ro/index.html'), /<meta\s+name="description"\s+content="([^"]+)"/), /fără cont/);
});

test('no page says "al cui este ziua"', () => {
  assert.deepEqual(
    allHtmlFiles.filter((file) => read(file).includes('al cui este ziua')),
    [],
  );
});

const RO_SEARCH_PHRASES = ['gratuit', 'online', 'whatsapp', 'confirmare'];

test('ro/index.html title, description and hero facts together use every Romanian search phrase', () => {
  const html = read('ro/index.html');
  const text = [
    attr(html, /<title>([^<]+)<\/title>/),
    attr(html, /<meta\s+name="description"\s+content="([^"]+)"/),
    attr(html, /<div class="facts">([\s\S]+?)<\/div>/),
  ]
    .join(' ')
    .toLowerCase();
  assert.deepEqual(
    RO_SEARCH_PHRASES.filter((phrase) => !text.includes(phrase)),
    [],
  );
});

const parseJsonLd = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, json]) => JSON.parse(json));
const ofType = (html, type) => parseJsonLd(html).filter((data) => data['@type'] === type);
const text = (html) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const canonicalOf = (html) => attr(html, /<link rel="canonical" href="([^"]+)"/);
const homeRoute = ROUTE_PAIRS.find((pair) => pair.key === 'home');
const HOMES = { en: homeRoute.en, ro: homeRoute.ro };
const breadcrumbFiles = [
  ...Object.values(OCCASIONS).map((o) => o.file),
  ...Object.values(OCCASIONS_RO).map((o) => o.file),
  ...ROUTE_PAIRS.filter((pair) => pair.guide).flatMap((pair) => [pair.en, pair.ro].filter(Boolean)),
];

test('every page JSON-LD block parses', () => {
  for (const file of allHtmlFiles) assert.doesNotThrow(() => parseJsonLd(read(file)), file);
});

for (const [lang, file] of Object.entries(HOMES)) {
  test(`${file} emits one WebApplication describing Petalpost as a free web app`, () => {
    const html = read(file);
    assert.deepEqual(ofType(html, 'WebApplication'), [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Petalpost',
        url: canonicalOf(html),
        inLanguage: lang,
        description: attr(html, /<meta\s+name="description"\s+content="([^"]+)"/),
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: lang === 'ro' ? 'RON' : 'USD' },
      },
    ]);
  });
}

for (const file of breadcrumbFiles) {
  test(`${file} emits a breadcrumb from its home page to its heading`, () => {
    const html = read(file);
    const home = read(HOMES[fileLang(file)]);
    const crumbs = ofType(html, 'BreadcrumbList');
    assert.equal(crumbs.length, 1);
    assert.deepEqual(
      crumbs[0].itemListElement.map(({ position, name, item }) => ({ position, name, item })),
      [
        { position: 1, name: fileLang(file) === 'ro' ? 'Acasă' : 'Home', item: canonicalOf(home) },
        { position: 2, name: text(attr(html, /<h1\b[^>]*>([\s\S]*?)<\/h1>/)), item: canonicalOf(html) },
      ],
    );
  });
}

const SCRIPT_CLOSE = 'Free </script><script>alert(1)</script>';

test('a home page description containing </script> stays inside its JSON-LD block', () => {
  const block = structuredData(HOMES.en, `<meta name="description" content="${SCRIPT_CLOSE}" />`);
  const [, json] = block.match(/^<script type="application\/ld\+json">([\s\S]*)<\/script>$/);
  assert.ok(json.includes('\\u003c/script>'), block);
  assert.ok(!json.includes('<'), block);
  assert.equal(JSON.parse(json).description, SCRIPT_CLOSE);
});

test('an occasion or guide heading containing </script> fails instead of reaching a breadcrumb', () => {
  const occasion = Object.values(OCCASIONS)[0];
  assert.throws(
    () => breadcrumb('en', SCRIPT_CLOSE, `${ORIGIN}${canonicalPath(occasion.file)}`),
    /is not plain text/,
    occasion.file,
  );
  const guide = ROUTE_PAIRS.find((pair) => pair.guide).en;
  assert.throws(() => structuredData(guide, `<h1>${SCRIPT_CLOSE}</h1>`), /is not plain text/, guide);
});

test('only occasion pages and guides emit a breadcrumb', () => {
  assert.deepEqual(
    allHtmlFiles.filter((file) => !breadcrumbFiles.includes(file) && ofType(read(file), 'BreadcrumbList').length),
    [],
  );
});

test('every Romanian occasion description uses a Romanian search phrase', () => {
  assert.deepEqual(
    Object.values(OCCASIONS_RO)
      .filter((o) => !RO_SEARCH_PHRASES.some((phrase) => o.description.toLowerCase().includes(phrase)))
      .map((o) => o.file),
    [],
  );
});

test('no page emits an FAQ, a rating or a review', () => {
  const types = (data) =>
    typeof data === 'object' && data !== null
      ? [data['@type'], ...Object.values(data).flatMap(types)].filter(Boolean)
      : [];
  const banned = ['FAQPage', 'AggregateRating', 'Rating', 'Review'];
  assert.deepEqual(
    allHtmlFiles.filter((file) =>
      parseJsonLd(read(file))
        .flatMap(types)
        .some((type) => banned.includes(type)),
    ),
    [],
  );
});

for (const [file, content] of await generatePages()) {
  test(`${file} matches the output of pnpm pages`, () =>
    assert.equal(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), content, 'run pnpm pages'));
}

test('pages, robots.txt and sitemap.xml share one origin', () => {
  const ogImages = pages.map(({ html }) => attr(html, /<meta property="og:image" content="([^"]+)"/));
  const urls = [...canonicals, ...ogImages, sitemapLine, ...locs].filter(Boolean);
  assert.equal(new Set(urls.map((url) => new URL(url).origin)).size, 1);
});

test('every indexed page with a footer has the same contact address', () => {
  const addresses = pages
    .filter(({ file }) => !file.endsWith('editor.html'))
    .map(({ html }) => attr(html, /href="mailto:([^"]+)"/));
  assert.ok(addresses.every(Boolean), 'a page has no contact address');
  assert.equal(new Set(addresses).size, 1);
});

test('no page loads a resource from another origin', () => {
  const external = allHtmlFiles.flatMap((file) =>
    [
      ...read(file).matchAll(
        /<(?:script|img|iframe)\b[^>]*\bsrc="(https?:\/\/|\/\/)[^"]*"|<link\b[^>]*\brel="(?:stylesheet|preload|icon)"[^>]*\bhref="(?:https?:\/\/|\/\/)[^"]*"/g,
      ),
    ].map(([tag]) => `${file}: ${tag}`),
  );
  assert.deepEqual(external, []);
});

test('no script writes a cookie', () => {
  const writers = readdirSync(new URL('../public/js', import.meta.url), { recursive: true })
    .map((file) => String(file).split(sep).join('/'))
    .filter((file) => file.endsWith('.js') && /document\.cookie|cookieStore/.test(read(`js/${file}`)));
  assert.deepEqual(writers, []);
});

for (const file of ['manage.html', 'ro/manage.html']) {
  test(`${file} has one section element for each tracker section`, () => {
    const body = read(file).match(/id="manageContent"[\s\S]*<\/main>/)[0];
    const ids = [...body.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(([, id]) => id);
    assert.deepEqual(
      ids,
      SECTIONS.map((section) => section.id),
    );
  });
}

for (const file of ['manage.html', 'ro/manage.html']) {
  test(`${file} puts every tracker section in the panel of a tab`, () => {
    const body = read(file).match(/id="manageContent"[\s\S]*<\/main>/)[0];
    const list = body.match(/id="trackerTabs"[\s\S]*?<\/div>/)[0];
    const tabs = [...list.matchAll(/<button\b[^>]*role="tab"[^>]*>/g)].map(([tag]) => ({
      id: tag.match(/\bid="([^"]+)"/)[1],
      panel: tag.match(/aria-controls="([^"]+)"/)[1],
    }));
    assert.deepEqual(
      tabs.map(({ id }) => id),
      ['tab-guests', 'tab-seating', 'tab-invitation', 'tab-settings'],
    );
    const panels = body.split(/(?=<div class="tab-panel\b[^>]*role="tabpanel")/).slice(1);
    assert.deepEqual(
      panels.map((panel) => [panel.match(/\bid="([^"]+)"/)[1], panel.match(/aria-labelledby="([^"]+)"/)[1]]),
      tabs.map(({ id, panel }) => [panel, id]),
    );
    const before = body.split(/<div\b[^>]*role="tabpanel"/)[0];
    assert.doesNotMatch(before, /<section\b/);
  });
}

test('the editor has a control for every invite field', () => {
  const editor = read('js/host-editor.js');
  assert.match(editor, /WORDING_FIELDS\.map\(\(f\) => inviteField\(f/);
  const missing = EDITABLE.filter((f) => !WORDING_FIELDS.includes(f) && !new RegExp(`['"]${f}['"]`).test(editor));
  assert.deepEqual(missing, []);
});

const styles = ['site', 'studio', 'stationery', 'app'].map((name) => read(`css/${name}.css`)).join('\n');

test('every template has its artwork and a known title face', () => {
  assert.deepEqual(
    TEMPLATES.filter(({ id }) => !existsSync(new URL(`../public/art/${id}.webp`, import.meta.url))).map(({ id }) => id),
    [],
  );
  const faces = ['script', 'display', 'italic', 'roman', 'modern'];
  assert.deepEqual(
    TEMPLATES.filter(({ typeface }) => !faces.includes(typeface)).map(({ id }) => id),
    [],
  );
});

test('no CSS custom property refers to itself', () => {
  const selfReferring = [...styles.matchAll(/(--[\w-]+):([^;]+);/g)]
    .filter(([, name, value]) => value.includes(`var(${name})`))
    .map(([, name]) => name);
  assert.deepEqual(selfReferring, []);
});

test('every page extends under the notch and keeps its content and the editor bar clear of it', () => {
  const withoutCover = allHtmlFiles.filter(
    (file) => !/<meta name="viewport" content="[^"]*viewport-fit=cover/.test(read(file)),
  );
  assert.deepEqual(withoutCover, []);

  const rule = (selector) =>
    styles
      .split(new RegExp(`\\n *${selector.replace('.', '\\.')} \\{`))
      .slice(1)
      .map((block) => block.split('}')[0])
      .join('');
  assert.match(rule('body'), /padding-left: env\(safe-area-inset-left\)/);
  assert.match(rule('body'), /padding-right: env\(safe-area-inset-right\)/);
  assert.match(read('css/studio.css'), /padding: [^;]*env\(safe-area-inset-bottom\)/);
});

test('css/app.css removes native appearance from date and time inputs on iOS', () => {
  const iosBlock = styles.match(/@supports\s*\(-webkit-touch-callout:\s*none\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.match(iosBlock, /input\[type='date'\]/);
  assert.match(iosBlock, /input\[type='time'\]/);
  assert.match(iosBlock, /-webkit-appearance:\s*none/);
  assert.match(iosBlock, /(?:^|[;\s])appearance:\s*none/m);
});

test('every page starts with a skip link to its main element', () => {
  const missing = allHtmlFiles.filter((file) => {
    const html = read(file);
    return !/<body>\s*<a class="skip" href="#main">/.test(html) || !/<main[^>]* id="main"/.test(html);
  });
  assert.deepEqual(missing, []);
});

test('index.html and ro/index.html show the hero, the occasions, the featured designs and the steps', () => {
  for (const [file, gallery, occasion] of [
    ['index.html', '/templates.html', '/wedding-invitations.html'],
    ['ro/index.html', '/ro/modele.html', '/ro/invitatii-nunta.html'],
  ]) {
    const index = read(file);
    const main = index.slice(index.indexOf('<main'), index.indexOf('</main>'));
    assert.match(main, /id="hero"[\s\S]*data-act="feature"/, file);
    assert.match(main, new RegExp(`class="btn" href="${gallery}"`), file);
    assert.ok(main.includes(`href="${occasion}"`), file);
    assert.match(main, /data-act="sample"/, file);
    assert.match(main, /id="how-it-works"/, file);
  }
});

test('vendor/html-to-image.js is the published html-to-image 1.11.11 dist/html-to-image.js', () => {
  const bytes = readFileSync(new URL('../public/vendor/html-to-image.js', import.meta.url));
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    '0181b9a4ea3351540751b2e72b6baecb5c2297093fcb0bd2af94fc531cb0fbda',
  );
});

let localServer;
const localUrl = async () => (await (localServer ??= startServer({ port: 0, memory: true }))).url;
after(async () => (await localServer)?.close());
const fetchLocal = async (path) => fetch(new URL(path, await localUrl()), { redirect: 'manual' });

const holdPort = async () => {
  const holder = createNetServer();
  await new Promise((done) => holder.listen(0, 'localhost', () => done(undefined)));
  const address = holder.address();
  if (typeof address === 'string') throw new Error('Expected TCP address');
  return { holder, port: address.port };
};
const portInUseMessage = (port) => new RegExp(`port ${port}\\b.*BROWSER_CHECK_PORT`, 's');

test('startServer rejects a port in use with a message naming the port and the browser-check port variable', async () => {
  const { holder, port } = await holdPort();
  try {
    await assert.rejects(startServer({ port, memory: true }), { message: portInUseMessage(port) });
  } finally {
    holder.close();
  }
});

test('the server command exits with a non-zero status and the same message on a port in use', async () => {
  const { holder, port } = await holdPort();
  try {
    const server = fileURLToPath(new URL('../scripts/server.js', import.meta.url));
    const { code, stderr } = await new Promise((done) => {
      execFile(process.execPath, [server, '--port', String(port), '--memory'], (error, _stdout, stderr) =>
        done({ code: error?.code ?? 0, stderr }),
      );
    });
    assert.notEqual(code, 0);
    assert.match(stderr, portInUseMessage(port));
  } finally {
    holder.close();
  }
});
const vercelHeaders = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
  .headers.filter((rule) => rule.source === '/(.*)')
  .flatMap((rule) => rule.headers);

for (const path of [
  '/',
  '/editor.html',
  '/ro/',
  '/ro/editor.html',
  '/css/site.css',
  '/missing.html',
  `/api/events/${'A'.repeat(22)}`,
  `/e/${'A'.repeat(22)}`,
  `/ro/e/${'A'.repeat(22)}`,
]) {
  test(`the local server sends the vercel.json headers on ${path}`, async () => {
    const response = await fetchLocal(path);
    assert.deepEqual(
      vercelHeaders.filter(({ key, value }) => response.headers.get(key) !== value).map(({ key }) => key),
      [],
    );
  });
}

for (const path of ['/fonts/dm-sans-400.woff2', '/art/wedding.webp', '/previews/wedding.jpg']) {
  test(`browsers reuse ${path} for 7 days, then for 30 days while they revalidate`, async () => {
    const response = await fetchLocal(path);
    assert.deepEqual(
      [response.status, response.headers.get('cache-control')],
      [200, 'public, max-age=604800, stale-while-revalidate=2592000'],
    );
    assert.ok(
      response.headers.has('vercel-cdn-cache-control'),
      'Vercel removes stale-while-revalidate from Cache-Control unless a CDN cache header is set',
    );
  });
}

for (const [path, cacheControl] of [
  ['/', null],
  ['/editor.html', null],
  ['/ro/', null],
  ['/css/site.css', null],
  ['/js/i18n.js', null],
  [`/api/events/${'A'.repeat(22)}`, 'no-store'],
  [`/e/${'A'.repeat(22)}`, 'no-store'],
]) {
  test(`${path} does not receive the font and artwork lifetime`, async () => {
    const { headers } = await fetchLocal(path);
    assert.deepEqual([headers.get('cache-control'), headers.get('vercel-cdn-cache-control')], [cacheControl, null]);
  });
}

test('the local server answers / and /ro/ with their index.html and pages by their file names', async () => {
  const responses = await Promise.all(['/', '/editor.html', '/ro/', '/ro/invitatii-botez.html'].map(fetchLocal));
  assert.deepEqual(await Promise.all(responses.map(async (r) => [r.status, await r.text()])), [
    [200, read('index.html')],
    [200, read('editor.html')],
    [200, read('ro/index.html')],
    [200, read('ro/invitatii-botez.html')],
  ]);
});

const nonSitePaths = [
  '/package.json',
  '/server/api.js',
  '/server/migrations/001_rsvp.sql',
  '/scripts/build.js',
  '/README.md',
];
for (const path of [
  '/editor',
  '/ro/editor',
  '/css/',
  '/.gitignore',
  '/.git/HEAD',
  '/scripts/../.env.local',
  ...nonSitePaths,
]) {
  test(`the local server answers ${path} with 404.html`, async () => {
    const response = await fetchLocal(path);
    assert.deepEqual([response.status, await response.text()], [404, read('404.html')]);
  });
}

for (const [from, to] of [
  ['/index.html?t=wedding', '/?t=wedding'],
  ['/ro?t=botez-porumbel', '/ro/?t=botez-porumbel'],
  ['/ro/index.html?t=botez-porumbel', '/ro/?t=botez-porumbel'],
]) {
  test(`the local server redirects ${from} to ${to} like vercel.json`, async () => {
    const response = await fetchLocal(from);
    assert.deepEqual([response.status, response.headers.get('location')], [301, to]);
  });
}

test('the local server routes /api paths to the API', async () => {
  const response = await fetchLocal(`/api/events/${'A'.repeat(22)}`);
  assert.deepEqual(
    [response.status, response.headers.get('cache-control'), await response.json()],
    [404, 'no-store', { error: 'This invitation does not exist. It may have been deleted.' }],
  );
});

test('the local server serves /e/{id} with dynamic OG metadata for published events and 404 when missing', async () => {
  const missing = await fetchLocal(`/e/${'A'.repeat(22)}`);
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('cache-control'), 'no-store');
  assert.match(await missing.text(), /<meta name="robots" content="noindex, nofollow" \/>/);

  const origin = new URL(await localUrl()).origin;
  const post = (path, body, headers = {}) =>
    fetch(new URL(path, origin), {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, ...headers },
      body: JSON.stringify(body),
    });
  const account = { email: 'host@example.test', password: 'lilac envelope 42' };
  assert.equal((await post('/api/account/sign-up', account)).status, 202);
  const { messages } = await (await fetch(new URL('/api/outbox', origin))).json();
  const token = messages.findLast((m) => m.to === account.email).text.match(/#token=(\S+)/)[1];
  assert.equal((await post('/api/account/verify', { token })).status, 200);
  const cookie = (await post('/api/account/sign-in', account)).headers.get('set-cookie').split(';')[0];

  const id = 'B'.repeat(22);
  const put = await fetch(new URL(`/api/events/${id}`, origin), {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${'s'.repeat(43)}`,
      'content-type': 'application/json',
      origin,
      cookie,
    },
    body: JSON.stringify({
      t: 'birthday',
      d: {
        eyebrow: "You're invited to",
        title: 'Zoe turns 30',
        hosts: 'Join Zoe',
        date: '2026-12-12',
        time: '14:00',
        venue: 'Willow Park',
        address: '24 Willow Lane',
        message: 'Cake and games.',
        rsvp: 'Reply soon',
        accent: null,
      },
    }),
  });
  assert.equal(put.status, 201);

  const page = await fetchLocal(`/e/${id}`);
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.match(html, /<meta property="og:title" content="Zoe turns 30 \| Petalpost" \/>/);
  assert.match(
    html,
    /<meta property="og:description" content="Saturday, December 12, 2026 at 2:00 PM · Willow Park" \/>/,
  );
});

const outDir = mkdtempSync(join(tmpdir(), 'petalpost-build-'));
after(() => rmSync(outDir, { recursive: true, force: true }));
buildSite(outDir);
const built = readdirSync(outDir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(outDir, join(entry.parentPath, entry.name)).split(sep).join('/'));

const references = (file) => {
  const text = readFileSync(join(outDir, file), 'utf8');
  const urls = file.endsWith('.html')
    ? [
        ...[...text.matchAll(/\b(?:src|href)="([^"]+)"/g)].map(([, url]) => url),
        ...[...text.matchAll(/<meta property="og:image" content="([^"]+)"/g)].map(([, url]) => new URL(url).pathname),
      ]
    : file.endsWith('.css')
      ? [...text.matchAll(/url\(([^)'"]+)\)/g)].map(([, url]) => url)
      : [...text.matchAll(/^import (?:[^'"]+ from )?'([^']+)'/gm)].map(([, url]) => url);
  return urls
    .filter((url) => !/^[a-z]+:/.test(url) && !url.startsWith('#') && !/^\/(_vercel|api)\//.test(url))
    .map((url) => new URL(url, `http://site/${file}`).pathname.slice(1))
    .map((path) => (!path || path.endsWith('/') ? `${path}index.html` : path));
};

test('invitation and personal links load guest scripts without host tools', () => {
  const hostOnly = ['host-editor', 'drafts', 'session', 'share-checks', 'share-sheet', 'keepsake'];
  for (const page of ['editor.html', 'ro/editor.html']) {
    const scripts = new Set(references(page).filter((file) => file.endsWith('.js')));
    for (const script of scripts) {
      for (const dependency of references(script)) scripts.add(dependency);
    }
    assert.ok(scripts.has('js/guest-view.js'), page);
    assert.deepEqual(
      hostOnly.filter((name) => scripts.has(`js/${name}.js`)),
      [],
      page,
    );
  }
});

test('the build contains every English and Romanian page and every file the built pages load or link to', () => {
  const seen = new Set();
  const queue = [...allHtmlFiles];
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    if (built.includes(file) && /\.(html|css|js)$/.test(file)) queue.push(...references(file));
  }
  assert.deepEqual([...seen].filter((file) => !built.includes(file)).sort(), []);
});

const jpegSize = (bytes) => {
  for (let i = 2; i + 9 < bytes.length; i += 2 + bytes.readUInt16BE(i + 2)) {
    if (bytes[i] !== 0xff) return null;
    if (bytes[i + 1] >= 0xc0 && bytes[i + 1] <= 0xc3) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)];
  }
  return null;
};

test('every template has a 1200 by 630 JPEG link preview image under 300 KB in public/ and in the build', () => {
  const problems = TEMPLATES.flatMap(({ id }) => {
    const path = linkPreviewPath(id);
    const file = fileURLToPath(new URL(`../public/${path}`, import.meta.url));
    if (!existsSync(file)) return [`${path} is missing; run pnpm previews`];
    const bytes = readFileSync(file);
    return [
      ...(bytes.length >= 300 * 1024 ? [`${path} is ${bytes.length} bytes, over 300 KB`] : []),
      ...(bytes[0] === 0xff && bytes[1] === 0xd8 && String(jpegSize(bytes)) === '1200,630'
        ? []
        : [`${path} is not a 1200 by 630 JPEG`]),
      ...(built.includes(path) ? [] : [`${path} is missing from the build`]),
    ];
  });
  assert.deepEqual(problems, []);
});

test('the build contains no package file, server code, migration, tooling, documentation, dotfile or type declaration', () => {
  const nonSite =
    /^(package\.json|pnpm-[\w-]+\.yaml|node_modules\/.*|(server|migrations|api|scripts|docs)\/.*|(.*\/)?\..*|.*\.d\.ts|.*\.md)$/;
  assert.deepEqual(
    built.filter((file) => nonSite.test(file)),
    [],
  );
});

test('the first family of every font stack is self-hosted, and every font file exists', () => {
  const fonts = read('css/fonts.css');
  const declared = new Set([...fonts.matchAll(/font-family: '?([^';]+)'?;/g)].map(([, family]) => family));
  const stacks = [...styles.matchAll(/(?:--serif:|font-family:|font:\s+400 100%\/1\.5)\s*([\w ]+),/g)].map(
    ([, family]) => family,
  );
  assert.deepEqual(
    stacks.filter((family) => !declared.has(family)),
    [],
  );
  const files = [...fonts.matchAll(/url\(\.\.\/fonts\/([^)]+)\)/g)].map(([, file]) => `fonts/${file}`);
  assert.ok(files.length > 0 && files.every((file) => file.endsWith('.woff2')));
  assert.deepEqual(
    files.filter((file) => !existsSync(new URL(`../public/${file}`, import.meta.url))),
    [],
  );
});

test('every page preloads the text font, and only the home pages preload the hero image', () => {
  const fonts = read('css/fonts.css');
  assert.match(read('css/site.css'), /\.hero:before \{\s*background: var\(--table\)/);
  assert.match(read('css/stationery.css'), /--table: url\(\.\.\/art\/table\.webp\)/);
  for (const file of allHtmlFiles) {
    const html = read(file);
    const preloads = [...html.matchAll(/<link\b[^>]*\brel="preload"[^>]*>/g)].map(([tag]) => ({
      as: attr(tag, /\bas="([^"]+)"/),
      href: attr(tag, /\bhref="([^"]+)"/),
      crossorigin: /\bcrossorigin\b/.test(tag),
    }));
    for (const { as, href, crossorigin } of preloads) {
      assert.match(href, /^\/(?!\/)/, `${file} preloads ${href} from another origin`);
      assert.ok(existsSync(new URL(`../public${href}`, import.meta.url)), `${file} preloads a missing ${href}`);
      if (as !== 'font') continue;
      assert.ok(crossorigin, `${file} preloads ${href} without crossorigin, so it downloads twice`);
      assert.ok(fonts.includes(`url(..${href})`), `${file} preloads ${href}, which no font face uses`);
    }
    assert.deepEqual(
      preloads.map(({ href }) => href),
      [...(html.includes('class="hero"') ? ['/art/table.webp'] : []), '/fonts/dm-sans-400.woff2'],
      file,
    );
  }
});
