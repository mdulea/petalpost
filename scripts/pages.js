// Generates the site HTML that crawlers must read without running JavaScript, from the template catalog,
// scripts/occasions.js and scripts/occasions-ro.js: one page per occasion in English and Romanian, and the
// regions between <!-- generated:NAME --> and <!-- /generated:NAME --> markers in public/ and public/ro/ pages, which
// are the hreflang links, JSON-LD structured data, the template feed filters and cards, the occasions directory, guide
// outlines and every page header and footer.
// It also writes sitemap.xml with every indexed page and its lastmod date. scripts/lastmod.json keeps each indexed
// page's date with a fingerprint of its content: the page text outside its generated regions, or the copy and example
// of an occasion page. A page whose fingerprint changed gets today's UTC date. Changes inside a generated region,
// such as a new footer link, leave every date alone.
// generatePages({ now, ledger }) dates a changed page with the date of now, by default the current time, and reads
// the stored dates from ledger, by default scripts/lastmod.json. It resolves a Map from file path relative to the
// repository root to its content, formatted with Prettier; check-site.js fails when a committed file differs from it.
// Run: pnpm pages, which writes the files.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import {
  COLOR_LABELS,
  STYLE_LABELS,
  UI,
  alternatesFor,
  canonicalPath,
  categoryLabel,
  fileLang,
  languageSwitchHref,
  routeForFile,
} from '../public/js/i18n.js';
import { renderSuite, tableStyle } from '../public/js/envelope.js';
import { icon } from '../public/js/glyphs.js';
import { CONTACT, editorUrl, makeInviteData, templatePreviewUrl } from '../public/js/invite.js';
import {
  TEMPLATE_COLORS,
  TEMPLATE_STYLES,
  categoriesFor,
  FEATURED,
  SIGNATURE,
  escapeHtml,
  getTemplate,
  templatesFor,
} from '../public/js/templates.js';
import { OCCASIONS } from './occasions.js';
import { OCCASIONS_RO } from './occasions-ro.js';
import { occasionExample } from './occasion-suites.js';
import { DIRECTORY_COPY } from './occasion-directory.js';

const repo = new URL('../', import.meta.url);
const root = new URL('public/', repo);
const LEDGER = 'scripts/lastmod.json';
const read = (file) => readFileSync(new URL(file, root), 'utf8');

// Every absolute URL derives from the index.html canonical, so changing the production origin starts there.
export const ORIGIN = new URL(read('index.html').match(/<link rel="canonical" href="([^"]+)"/)[1]).origin;

export const OCCASIONS_BY_LANG = {
  en: OCCASIONS,
  ro: OCCASIONS_RO,
};

const PAGE_COPY = {
  en: {
    brandLabel: 'Petalpost home',
    skip: 'Skip to content',
    navLabel: 'Main',
    designs: { href: '/templates.html', label: 'Designs' },
    allOccasions: { href: '/occasions.html', label: 'All occasions' },
    howItWorks: { href: '/#how-it-works', label: 'How it works' },
    favorites: { href: '/templates.html#favorites', label: 'Favorites' },
    language: 'Language',
    menu: 'Menu',
    close: 'Close',
    makeYourOwn: 'Create invitation',
    editorHref: '/editor.html',
    signIn: { href: '/sign-in.html', label: 'Sign in' },
    account: 'Account',
    myInvitations: { href: '/my-invitations.html', label: 'My invitations' },
    settings: { href: '/account-settings.html', label: 'Account settings' },
    signOut: 'Sign out',
    startInvite: 'Start your invite',
    moreOccasions: 'More occasions',
    allDesigns: 'View all designs',
    footerTagline: 'Made for the people you love to gather.',
    footerNavLabel: 'Footer',
    footerOccasions: 'Occasions',
    footerTemplates: { href: '/templates.html', label: 'All designs' },
    footerGuides: 'Guides',
    footerGuideLinks: [
      { href: '/invitation-wording.html', label: 'Invitation wording' },
      { href: '/when-to-send-invitations.html', label: 'When to send invitations' },
    ],
    footerSite: 'Petalpost',
    footerHome: { href: '/', label: 'Home' },
    footerEditor: { href: '/editor.html', label: 'Make an invite' },
    footerAbout: { href: '/about.html', label: 'About' },
    footerHelp: { href: '/help.html', label: 'Help' },
    footerPrivacy: { href: '/privacy.html', label: 'Privacy' },
    footerTerms: { href: '/terms.html', label: 'Terms' },
    footerContact: 'Contact',
    footerLang: { href: '/ro/', lang: 'ro', label: 'Română' },
    outline: 'Guide outline',
    legalOutline: 'Contents',
    currency: 'USD',
    ogLocale: 'en_US',
    ogImage: `${ORIGIN}/og-image.jpg`,
    ogImageAlt:
      'Petalpost: a wine envelope and a rose wedding invitation beside the words An invitation worth keeping.',
  },
  ro: {
    brandLabel: 'Petalpost acasă',
    skip: 'Sari la conținut',
    navLabel: 'Navigare principală',
    designs: { href: '/ro/modele.html', label: 'Modele' },
    allOccasions: { href: '/ro/ocazii.html', label: 'Toate ocaziile' },
    howItWorks: { href: '/ro/#how-it-works', label: 'Cum funcționează' },
    favorites: { href: '/ro/modele.html#favorites', label: 'Favorite' },
    language: 'Limba',
    menu: 'Meniu',
    close: 'Închide',
    makeYourOwn: 'Creează invitație',
    editorHref: '/ro/editor.html',
    signIn: { href: '/ro/autentificare.html', label: 'Conectare' },
    account: 'Cont',
    myInvitations: { href: '/ro/invitatiile-mele.html', label: 'Invitațiile mele' },
    settings: { href: '/ro/setari-cont.html', label: 'Setările contului' },
    signOut: 'Deconectare',
    startInvite: 'Începe invitația',
    moreOccasions: 'Alte ocazii',
    allDesigns: 'Vezi toate modelele',
    footerTagline: 'Pentru oamenii pe care îi aduni cu drag.',
    footerNavLabel: 'Subsol',
    footerOccasions: 'Ocazii',
    footerTemplates: { href: '/ro/modele.html', label: 'Toate modelele' },
    footerGuides: 'Ghiduri',
    footerGuideLinks: [
      { href: '/ro/text-invitatii.html', label: 'Texte pentru invitații' },
      { href: '/ro/cand-sa-trimiti-invitatiile.html', label: 'Când să trimiți invitațiile' },
      { href: '/ro/invitatii-digitale-sau-tiparite.html', label: 'Invitații digitale sau tipărite' },
    ],
    footerSite: 'Petalpost',
    footerHome: { href: '/ro/', label: 'Acasă' },
    footerEditor: { href: '/ro/editor.html', label: 'Creează invitație' },
    footerAbout: { href: '/ro/despre.html', label: 'Despre' },
    footerHelp: { href: '/ro/ajutor.html', label: 'Ajutor' },
    footerPrivacy: { href: '/ro/confidentialitate.html', label: 'Confidențialitate' },
    footerTerms: { href: '/ro/termeni.html', label: 'Termeni' },
    footerContact: 'Contact',
    footerLang: { href: '/', lang: 'en', label: 'English' },
    outline: 'Cuprinsul ghidului',
    legalOutline: 'Cuprins',
    currency: 'RON',
    ogLocale: 'ro_RO',
    ogImage: `${ORIGIN}/ro/og-image.jpg`,
    ogImageAlt:
      'Petalpost: un plic vișiniu și o invitație de nuntă cu trandafiri alături de mesajul O invitație de păstrat.',
  },
};

const hreflangLinks = (file) =>
  alternatesFor(file, ORIGIN)
    .map(({ hreflang, href }) => `<link rel="alternate" hreflang="${hreflang}" href="${href}" />`)
    .join('\n    ');

// A JSON-LD block. Its script type makes it a data block that the browser never runs, so script-src 'self' allows it.
// Escaping < keeps a value from closing the script element.
const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c')}</script>`;

// Describes Petalpost as a free web application on the home page in lang, under that page's meta description.
const webApplication = (lang, description) =>
  jsonLd({
    '@type': 'WebApplication',
    name: 'Petalpost',
    url: `${ORIGIN}${PAGE_COPY[lang].footerHome.href}`,
    inLanguage: lang,
    description,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: PAGE_COPY[lang].currency },
  });

// Two levels: the home page in the page's language, then the page itself under its heading.
// The heading is plain text; markup or an entity would reach crawlers verbatim, so it throws.
export const breadcrumb = (lang, heading, url) => {
  if (/[<&]/.test(heading)) throw new Error(`breadcrumb heading "${heading}" is not plain text`);
  return jsonLd({
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: PAGE_COPY[lang].footerHome.label,
        item: `${ORIGIN}${PAGE_COPY[lang].footerHome.href}`,
      },
      { '@type': 'ListItem', position: 2, name: heading, item: url },
    ],
  });
};

// Fills the structured region of a hand-written page: a WebApplication on the home pages, a breadcrumb on the guides.
// It reads the committed meta description or h1, so the JSON-LD repeats the visible text. Any other page throws.
export const structuredData = (file, html) => {
  const lang = fileLang(file);
  const route = routeForFile(file);
  if (route?.key === 'home') {
    return webApplication(lang, html.match(/<meta\s+name="description"\s+content="([^"]+)"/)[1]);
  }
  if (route?.guide) {
    const heading = html
      .match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1]
      .replace(/\s+/g, ' ')
      .trim();
    return breadcrumb(lang, heading, `${ORIGIN}${canonicalPath(file)}`);
  }
  throw new Error(`${file} has a structured-data region but is neither a home page nor a guide`);
};

const occasionLinks = (categories, lang) => {
  const occasions = OCCASIONS_BY_LANG[lang];
  return categories.map((c) => `<a href="${canonicalPath(occasions[c].file)}">${categoryLabel(c, lang)}</a>`).join('');
};

// The arch of an occasion: one of the six tiles of art/occasions.webp in the order of categoriesFor, or for an
// occasion after them the artwork of its first template.
const archOf = (category, lang) => {
  const index = categoriesFor(lang).indexOf(category);
  if (index < 6) return `<i class="art a${index}"></i>`;
  const template = templatesFor(lang).find((t) => t.category === category);
  return `<i class="art" style="background: url(/art/${template.id}.webp) center top / cover"></i>`;
};

// The occasion arches of the home page. The Romanian page has nine, which fill three rows of three on a phone.
function occasionGrid(file) {
  const lang = fileLang(file);
  const categories = categoriesFor(lang);
  return `<div class="ocGrid${categories.length > 6 ? ' nine' : ''}">${arches(categories, lang)}</div>`;
}

const arches = (categories, lang) =>
  categories
    .map(
      (c) =>
        `<a href="${canonicalPath(OCCASIONS_BY_LANG[lang][c].file)}">${archOf(c, lang)}${DIRECTORY_COPY[lang][c][0]}</a>`,
    )
    .join('');

// The occasions directory names every occasion of the page's language with a line about it.
function occasionDirectory(file) {
  const lang = fileLang(file);
  return `<div class="ocGrid ocDirectory">${categoriesFor(lang)
    .map((c) => {
      const [heading, line] = DIRECTORY_COPY[lang][c];
      return `<a href="${canonicalPath(OCCASIONS_BY_LANG[lang][c].file)}">${archOf(c, lang)}<h2>${heading}</h2><p>${line}</p></a>`;
    })
    .join('')}</div>`;
}

// One design of a gallery: its card and envelope on the tabletop, which opens the design's page, or its dialog with
// gallery.js, then the heart and the button that plays the opening. The data attributes are what feed.js filters by.
const design = (t, lang, tag = 'article') => {
  const copy = UI[lang].gallery;
  const sample = makeInviteData(t, undefined, lang);
  const heading = tag === 'li' ? 'h2' : 'h3';
  return `<${tag} class="design" data-template-id="${t.id}" data-category="${t.category}" data-style="${t.style}" data-color="${t.color}">
    <a class="sheet ${t.color}" href="${templatePreviewUrl(t.id, lang)}" data-act="detail" data-value="${t.id}" aria-label="${t.name}" style="${escapeHtml(tableStyle(t))}">${renderSuite(t, sample, { sample: true, lang })}</a>
    <button type="button" class="tool" data-act="favorite" data-value="${t.id}" aria-pressed="false" title="${copy.favorite}" aria-label="${copy.favorite}: ${t.name}">${icon('heart')}</button>
    <button type="button" class="tool sampleTool" data-act="sample" data-value="${t.id}" title="${copy.opening}" aria-label="${copy.opening}: ${t.name}">${icon('play')}</button>
    <${heading}>${t.name}</${heading}><span>${categoryLabel(t.category, lang)}</span>
  </${tag}>`;
};
const gallery = (templates, lang) => `<div class="gallery">${templates.map((t) => design(t, lang)).join('')}</div>`;

const signature = (file) => {
  const lang = fileLang(file);
  return gallery(
    SIGNATURE.map((id) => getTemplate(id, lang)),
    lang,
  );
};

// The first design of the home page hero. landing.js turns through the others.
const hero = (file) => {
  const lang = fileLang(file);
  const copy = UI[lang].gallery;
  const t = getTemplate(FEATURED[0], lang);
  const sample = makeInviteData(t, undefined, lang);
  return `<div class="heroDisplay">
    <button type="button" class="heroImage" data-act="detail" data-value="${t.id}" aria-label="${t.name}">${renderSuite(t, sample, { sample: true, lang })}</button>
    <div class="heroSwitch">
      <button type="button" class="tool" data-act="feature" data-value="-1" title="${copy.previous}" aria-label="${copy.previous}">${icon('back')}</button>
      <span aria-live="polite">${t.name}</span>
      <button type="button" class="tool" data-act="feature" data-value="1" title="${copy.next}" aria-label="${copy.next}">${icon('right')}</button>
    </div>
  </div>`;
};

// The gallery of every design in the page's language: the occasion pills, the style and color selects, the count and
// the designs, which feed.js filters and searches.
const feed = (file) => {
  const lang = fileLang(file);
  const copy = UI[lang].templateFeed;
  const templates = templatesFor(lang);
  const pill = (value, label) =>
    `<button type="button" class="pill" data-act="filter" data-value="${value}" aria-pressed="${value === 'all'}">${label}</button>`;
  const select = (id, label, values, labels) =>
    `<select id="${id}" aria-label="${label}"><option value="all">${label}</option>${values
      .map((v) => `<option value="${v}">${labels[v]}</option>`)
      .join('')}</select>`;
  return `
  <div class="pills" role="group" aria-label="${copy.occasion}">${pill('all', copy.all)}${categoriesFor(lang)
    .map((c) => pill(c, categoryLabel(c, lang)))
    .join('')}</div>
  <div class="filterrow"><span id="feedCount" role="status">${copy.count(templates.length)}</span>
    ${select('style', copy.style, TEMPLATE_STYLES, STYLE_LABELS[lang])}
    ${select('color', copy.color, TEMPLATE_COLORS, COLOR_LABELS[lang])}
  </div>
  <ul class="gallery" id="feedGrid" role="list">${templates.map((t) => design(t, lang, 'li')).join('')}</ul>
  <div class="empty" id="feedEmpty" hidden>${icon('search', 32)}<h2>${copy.none}</h2>
    <button type="button" class="btn" id="feedClear">${copy.clear}</button></div>
  <div class="empty" id="favoritesEmpty" hidden>${icon('heart', 32)}<h2>${copy.noFavorites}</h2><p>${copy.favoritesHint}</p>
    <a class="btn" href="#">${copy.browse}</a></div>`;
};

const LANGUAGE_NAMES = { en: 'English', ro: 'Română' };

const brand = (copy) =>
  `<a class="brand" href="${copy.footerHome.href}" aria-label="${copy.brandLabel}"><img alt="" src="/art/mark.svg" width="43" height="43" />Petalpost</a>`;
const links = (list) => list.map(({ href, label }) => `<a href="${href}">${label}</a>`).join('');
const occasionPages = (lang) =>
  categoriesFor(lang).map((c) => ({
    href: canonicalPath(OCCASIONS_BY_LANG[lang][c].file),
    label: categoryLabel(c, lang),
  }));
const guidePages = (copy) => [...copy.footerGuideLinks, copy.footerHelp];

// The pages where a host works or signs in end in one line of links, without the lists that lead a visitor on.
const WORK_PAGES = [
  'manage',
  'my-invitations',
  'account-settings',
  'sign-in',
  'sign-up',
  'verify-email',
  'reset-password',
];
const shortFooter = (lang) => {
  const copy = PAGE_COPY[lang];
  return `
  <footer class="shortFooter">
    <nav class="wrap" aria-label="${copy.footerNavLabel}">
      ${links([copy.footerHelp, copy.footerPrivacy, copy.footerTerms])}
      <a href="mailto:${CONTACT}">${CONTACT}</a>
      <a href="${copy.footerLang.href}" hreflang="${copy.footerLang.lang}" lang="${copy.footerLang.lang}">${copy.footerLang.label}</a>
    </nav>
  </footer>`;
};

// Footer links are root-relative so 404.html and nested /ro/ pages link cleanly to the same destinations.
const footer = (lang) => {
  const copy = PAGE_COPY[lang];
  return `
  <footer>
    <nav class="wrap foot" aria-label="${copy.footerNavLabel}">
      <div>${brand(copy)}<p>${copy.footerTagline}</p></div>
      <div><h2>${copy.footerOccasions}</h2>${links([...occasionPages(lang), copy.footerTemplates])}</div>
      <div><h2>${copy.footerGuides}</h2>${links([...guidePages(copy), copy.howItWorks])}</div>
      <div><h2>${copy.footerSite}</h2>${links([copy.myInvitations, copy.footerAbout, copy.footerPrivacy, copy.footerTerms])}
        <a href="mailto:${CONTACT}">${CONTACT}</a>
        <a href="${copy.footerLang.href}" hreflang="${copy.footerLang.lang}" lang="${copy.footerLang.lang}">${copy.footerLang.label}</a></div>
    </nav>
  </footer>`;
};

const languageLinks = (file) =>
  Object.entries(LANGUAGE_NAMES)
    .map(([code, name]) => {
      const current = code === fileLang(file);
      const href = current ? canonicalPath(file) : languageSwitchHref(file);
      return `<a href="${href}" hreflang="${code}" lang="${code}"${current ? ' aria-current="true"' : ''}>${name}</a>`;
    })
    .join('');

// The account entry: the Sign in link, or the account menu that site-header.js shows in its place to a signed-in
// host. The header and the drawer each hold one.
const accountEntry = (copy) => `
  <a class="tool" href="${copy.signIn.href}" title="${copy.signIn.label}" aria-label="${copy.signIn.label}" data-account-sign-in>${icon('user', 21)}</a>
  <details class="drop account" data-account-menu hidden>
    <summary class="tool" title="${copy.account}" aria-label="${copy.account}">${icon('user', 21)}</summary>
    <div><p class="accountEmail" data-account-email></p>
      <a href="${copy.settings.href}">${copy.settings.label}</a>
      <button type="button" data-account-sign-out>${copy.signOut}</button></div>
  </details>`;

// Every page but the editor has this site header, and the drawer that its menu button opens on narrow screens.
// site-header.js opens the drawer, closes the drop-downs and fills the account entry.
const header = (file) => {
  const lang = fileLang(file);
  const copy = PAGE_COPY[lang];
  const drop = (name, body, css = '') =>
    `<details class="drop ${css}"><summary>${name}${icon('down', 15)}</summary><div>${body}</div></details>`;
  const occasions = links([...occasionPages(lang), copy.allOccasions]);
  const guides = links(guidePages(copy));
  return `
  <header class="site">
    <div class="topbar wrap">
      ${brand(copy)}
      <nav class="mainnav" aria-label="${copy.navLabel}">
        <a href="${copy.designs.href}" data-nav="designs">${copy.designs.label}</a>
        ${drop(copy.footerOccasions, occasions)}
        <a href="${copy.howItWorks.href}">${copy.howItWorks.label}</a>
        ${drop(copy.footerGuides, guides)}
      </nav>
      <div class="navtools">
        ${drop(`${icon('globe', 18)}<span class="visually-hidden">${copy.language}</span> ${lang.toUpperCase()}`, languageLinks(file), 'lang')}
        <span class="divider"></span>
        <a class="tool hearts" href="${copy.favorites.href}" title="${copy.favorites.label}" aria-label="${copy.favorites.label}">${icon('heart', 21)}</a>
        ${accountEntry(copy)}
        <a class="mine" href="${copy.myInvitations.href}">${copy.myInvitations.label}</a>
        <a class="btn small" href="${copy.editorHref}" data-create>${copy.makeYourOwn}</a>
        <button type="button" class="tool" data-act="menu" title="${copy.menu}" aria-label="${copy.menu}">${icon('menu')}</button>
      </div>
    </div>
  </header>
  <dialog class="drawer" id="menu" aria-label="${copy.menu}">
    <button type="button" class="tool close" data-act="close-menu" title="${copy.close}" aria-label="${copy.close}">${icon('x')}</button>
    ${brand(copy)}
    <div class="mobilelinks">
      <a class="btn" href="${copy.editorHref}" data-create>${copy.makeYourOwn}</a>
      ${links([copy.designs, copy.myInvitations, copy.favorites, copy.howItWorks])}
      <a href="${copy.signIn.href}" data-account-sign-in>${copy.signIn.label}</a>
      <a href="${copy.settings.href}" data-account-settings hidden>${copy.settings.label}</a>
      <h3>${copy.footerOccasions}</h3>${links(occasionPages(lang))}
      <h3>${copy.footerGuides}</h3>${guides}
      <h3>${copy.language}</h3>${languageLinks(file)}
    </div>
  </dialog>
  <script type="module" src="/js/site-header.js"></script>`;
};

// The outline of a guide or legal page links to each <h2 id> in page order.
const guideOutline = (file, html) => {
  const sections = [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)];
  const copy = PAGE_COPY[fileLang(file)];
  const title = routeForFile(file)?.guide ? copy.outline : copy.legalOutline;
  return `
  <p class="guide-outline-title" id="guide-outline-title">${title}</p>
  <ol>${sections.map(([, id, heading], i) => `<li><a href="#${id}"><span class="guide-step">${String(i + 1).padStart(2, '0')}</span>${heading.replace(/\s+/g, ' ').trim()}</a></li>`).join('')}</ol>`;
};

const REGIONS = {
  header,
  hreflang: (file) => hreflangLinks(file),
  structured: structuredData,
  feed,
  hero,
  signature,
  occasions: occasionGrid,
  directory: occasionDirectory,
  footer: (file) => (WORK_PAGES.includes(routeForFile(file)?.key) ? shortFooter : footer)(fileLang(file)),
  outline: guideOutline,
};

const guideSection = ({ heading, intro = [], paragraphs = [], list, quotes }) => `
  <h2>${heading}</h2>
  ${intro.map((p) => `<p>${p}</p>`).join('')}
  ${list ? `<ul>${list.map((item) => `<li>${item}</li>`).join('')}</ul>` : ''}
  ${quotes ? quotes.map((q) => `<blockquote><p>${q}</p></blockquote>`).join('') : ''}
  ${paragraphs.map((p) => `<p>${p}</p>`).join('')}`;

function occasionPage(category, lang) {
  const copy = PAGE_COPY[lang];
  const o = OCCASIONS_BY_LANG[lang][category];
  const title = `Petalpost | ${o.heading}`;
  const url = `${ORIGIN}${canonicalPath(o.file)}`;
  const templates = templatesFor(lang).filter((t) => t.category === category);
  const others = categoriesFor(lang).filter((c) => c !== category);
  const example = occasionExample(templates[0], lang);
  const html = `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${title}</title>
    <meta name="description" content="${o.description}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${url}" />
    <!-- generated:hreflang -->${hreflangLinks(o.file)}<!-- /generated:hreflang -->
    ${breadcrumb(lang, o.heading, url)}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Petalpost" />
    <meta property="og:locale" content="${copy.ogLocale}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${o.description}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${copy.ogImage}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${copy.ogImageAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/css/fonts.css" />
    <link rel="stylesheet" href="/css/site.css" />
    <link rel="stylesheet" href="/css/studio.css" />
    <link rel="stylesheet" href="/css/stationery.css" />
    <link rel="stylesheet" href="/css/app.css" />
  </head>
  <body>
    <a class="skip" href="#main">${copy.skip}</a>
    <!-- generated:header -->${header(o.file)}<!-- /generated:header -->
    <main id="main">
      <section class="wrap collection" aria-labelledby="occasion-title">
        <div class="sectionHead">
          <div>
            <h1 id="occasion-title">${o.heading}</h1>
            <p class="lead">${o.lead}</p>
          </div>
          <a class="btn" href="${editorUrl(templates[0].id, lang)}">${copy.startInvite}</a>
        </div>
        ${example}
        ${gallery(templates, lang)}
      </section>
      <div class="prose occasionGuide">${o.sections.map(guideSection).join('')}</div>
      <section class="wrap occasions" aria-labelledby="more-title">
        <div class="sectionHead"><h2 id="more-title">${copy.moreOccasions}</h2><a class="all" href="${copy.designs.href}">${icon('grid', 17)}${copy.allDesigns}</a></div>
        <div class="extras">${occasionLinks(others, lang)}</div>
      </section>
    </main>
    <!-- generated:footer -->${footer(lang)}<!-- /generated:footer -->
    <script type="module" src="/js/page.js"></script>
    <script src="/js/analytics.js"></script>
    <script defer src="/_vercel/insights/script.js"></script>
  </body>
</html>
`;
  return { html, content: JSON.stringify({ occasion: o, example }) };
}

// A generated region with its markers: the opening marker, the region name and the closing marker are groups 1 to 3.
const GENERATED = /(<!-- generated:(\w+) -->)[\s\S]*?(<!-- \/generated:\2 -->)/g;

// Replaces the content of every known marker region in html. A region reads the file name and the committed html.
const fillRegions = (file, html) =>
  html.replace(GENERATED, (match, open, name, close) =>
    REGIONS[name] ? `${open}${REGIONS[name](file, html)}${close}` : match,
  );

function siteHtmlFiles() {
  const files = readdirSync(root).filter((f) => f.endsWith('.html'));
  const roDir = new URL('ro', root);
  if (existsSync(roDir)) {
    for (const f of readdirSync(roDir).filter((name) => name.endsWith('.html'))) files.push(`ro/${f}`);
  }
  return files;
}

// The fingerprint of a page's content: its text with every generated region emptied, runs of whitespace joined and
// whitespace next to a tag bracket dropped, so neither a generated region nor reformatting changes it.
export const contentFingerprint = (text) => {
  const content = text
    .replace(GENERATED, '$1$3')
    .replace(/\s+/g, ' ')
    .replace(/ ?([<>]) ?/g, '$1');
  return createHash('sha256').update(content).digest('hex').slice(0, 16);
};

// The new ledger from the fingerprint of each indexed page: an unchanged page keeps its date, a changed or new page
// gets today, and a page missing from fingerprints leaves the ledger. Keys are sorted, so the output is stable.
export function nextLedger(fingerprints, ledger, today) {
  const next = {};
  for (const file of [...fingerprints.keys()].sort()) {
    const fingerprint = fingerprints.get(file);
    const lastmod = ledger[file]?.fingerprint === fingerprint ? ledger[file].lastmod : today;
    next[file] = { lastmod, fingerprint };
  }
  return next;
}

// The UTC calendar date as YYYY-MM-DD, which the sitemap check compares with the current time.
const utcDate = (date) => date.toISOString().slice(0, 10);

// The stored ledger, or an empty one before the first run.
const readLedger = () => {
  const url = new URL(LEDGER, repo);
  return existsSync(url) ? JSON.parse(readFileSync(url, 'utf8')) : {};
};

// The sitemap.xml text for a list of {loc, lastmod} entries, in list order.
const sitemap = (urls) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(({ loc, lastmod }) => `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>\n`).join('')}</urlset>
`;

export async function generatePages({ now = new Date(), ledger: stored = readLedger() } = {}) {
  const raw = new Map();
  // The generated example and the occasion copy both supply page content.
  const occasionContent = new Map();
  for (const lang of ['en', 'ro']) {
    for (const c of categoriesFor(lang)) {
      const occasion = OCCASIONS_BY_LANG[lang][c];
      const { html, content } = occasionPage(c, lang);
      raw.set(occasion.file, html);
      occasionContent.set(occasion.file, content);
    }
  }
  for (const file of siteHtmlFiles().filter((f) => !raw.has(f))) {
    const html = read(file);
    if (html.includes('<!-- generated:')) raw.set(file, fillRegions(file, html));
  }
  const config = await resolveConfig(new URL('index.html', root));
  const pages = new Map();
  for (const [file, html] of raw) pages.set(file, await format(html, { ...config, parser: 'html' }));

  const fingerprints = new Map();
  const locs = new Map();
  for (const file of siteHtmlFiles()) {
    const html = pages.get(file) ?? read(file);
    if (!/<meta name="robots" content="index/.test(html)) continue;
    fingerprints.set(file, contentFingerprint(occasionContent.get(file) ?? html));
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/);
    if (!canonical)
      throw new Error(`${file} allows indexing but has no canonical link, so the sitemap cannot list it.`);
    locs.set(file, canonical[1]);
  }
  const ledger = nextLedger(fingerprints, stored, utcDate(now));
  const urls = [...locs].map(([file, loc]) => ({ loc, lastmod: ledger[file].lastmod }));
  urls.sort((a, b) => (a.loc < b.loc ? -1 : 1));

  const output = new Map([...pages].map(([file, html]) => [`public/${file}`, html]));
  output.set('public/sitemap.xml', sitemap(urls));
  output.set(LEDGER, await format(JSON.stringify(ledger), { ...config, parser: 'json' }));
  return output;
}

if (import.meta.main) {
  for (const [file, content] of await generatePages()) {
    const target = fileURLToPath(new URL(file, repo));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}
