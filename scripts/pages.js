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
  localeOf,
  pagePath,
  routeForFile,
} from '../public/js/i18n.js';
import { CONTACT, editorUrl, makeInviteData, templatePreviewUrl } from '../public/js/invite.js';
import {
  TEMPLATE_COLORS,
  TEMPLATE_STYLES,
  categoriesFor,
  popularTemplatesFor,
  renderInvite,
  templatesFor,
} from '../public/js/templates.js';
import { OCCASIONS } from './occasions.js';
import { OCCASIONS_RO } from './occasions-ro.js';
import { occasionExample, suiteOf } from './occasion-suites.js';
import { DIRECTORY_COPY, hasTopMotif, occasionArt, occasionThumb } from './occasion-art.js';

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
    navLinks: [
      { href: pagePath('occasions', 'en'), label: 'Occasions' },
      { href: '/invitation-wording.html', label: 'Guides' },
      { href: '/about.html#how-it-works', label: 'How it works' },
    ],
    makeYourOwn: 'Make your own',
    editorHref: '/editor.html',
    signIn: { href: '/sign-in.html', label: 'Sign in' },
    account: 'Account',
    myInvitations: { href: '/my-invitations.html', label: 'My invitations' },
    settings: { href: '/account-settings.html', label: 'Account settings' },
    signOut: 'Sign out',
    startInvite: 'Start your invite',
    popular: 'Popular',
    moreOccasions: 'More occasions',
    moreLead: 'Every design takes your names, date and address, in the fonts and colors you choose.',
    footerTagline: 'Petalpost. Made for the people you love to gather.',
    footerNavLabel: 'Footer',
    footerOccasions: 'Occasions',
    footerTemplates: { href: '/templates.html', label: 'All templates' },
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
    switchShort: 'RO',
    switchLabel: 'Română',
    switchLang: 'ro',
    langSheet: {
      title: 'Choose a language',
      lead: 'Petalpost is in English and Romanian.',
      close: 'Close',
      cancel: 'Cancel',
      apply: 'Apply',
    },
    outline: 'Guide outline',
    legalOutline: 'Contents',
    currency: 'USD',
    ogLocale: 'en_US',
    ogImage: `${ORIGIN}/og-image.png`,
    ogImageAlt: 'Petalpost: three hand-drawn invitation cards beside the words Your day, your invite.',
  },
  ro: {
    brandLabel: 'Petalpost acasă',
    skip: 'Sari la conținut',
    navLabel: 'Navigare principală',
    navLinks: [
      { href: pagePath('occasions', 'ro'), label: 'Ocazii' },
      { href: '/ro/text-invitatii.html', label: 'Ghiduri' },
      { href: '/ro/despre.html#cum-functioneaza', label: 'Cum funcționează' },
    ],
    makeYourOwn: 'Creează invitația',
    editorHref: '/ro/editor.html',
    signIn: { href: '/ro/autentificare.html', label: 'Conectare' },
    account: 'Cont',
    myInvitations: { href: '/ro/invitatiile-mele.html', label: 'Invitațiile mele' },
    settings: { href: '/ro/setari-cont.html', label: 'Setările contului' },
    signOut: 'Deconectare',
    startInvite: 'Începe invitația',
    popular: 'Popular',
    moreOccasions: 'Alte ocazii',
    moreLead: 'Fiecare model acceptă numele, data și adresa, cu fonturile și culorile alese de tine.',
    footerTagline: 'Petalpost. Făcut pentru oamenii pe care îi aduni cu drag.',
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
    switchShort: 'EN',
    switchLabel: 'English',
    switchLang: 'en',
    langSheet: {
      title: 'Alege limba',
      lead: 'Petalpost este în engleză și română.',
      close: 'Închide',
      cancel: 'Renunță',
      apply: 'Aplică',
    },
    outline: 'Cuprinsul ghidului',
    legalOutline: 'Cuprins',
    currency: 'RON',
    ogLocale: 'ro_RO',
    ogImage: `${ORIGIN}/ro/og-image.png`,
    ogImageAlt: 'Petalpost: trei invitații ilustrate alături de mesajul Ziua ta, invitația ta.',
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
  return categories
    .map((c) => `<a class="chip-link" href="${canonicalPath(occasions[c].file)}">${categoryLabel(c, lang)}</a>`)
    .join('');
};

// The directory names the six shared occasions first and then those available only in the directory's language.
const SHARED_OCCASIONS = ['Wedding', 'Birthday', 'Baby shower', 'Brunch', 'Graduation', 'Housewarming'];

function occasionDirectory(file) {
  const lang = fileLang(file);
  const occasions = OCCASIONS_BY_LANG[lang];
  const copy = DIRECTORY_COPY[lang];
  const categories = [...SHARED_OCCASIONS, ...categoriesFor(lang).filter((c) => !SHARED_OCCASIONS.includes(c))];
  return categories
    .map((category) => {
      const [heading, tag, line] = copy.cards[category] ?? [categoryLabel(category, lang), '', ''];
      const motif = hasTopMotif(category) ? ' occasion-directory-card--motif' : '';
      return `<a class="occasion-directory-card${motif}" href="${canonicalPath(occasions[category].file)}">
        <div class="occasion-directory-art">${occasionArt(category)}${occasionThumb(category)}</div>
        <h2>${heading}</h2>
        ${tag ? `<span class="occasion-directory-tag">${tag}</span>` : ''}
        ${line ? `<p class="occasion-directory-line">${line}</p>` : ''}
        <span class="occasion-directory-go">${copy.explore}<svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg></span>
      </a>`;
    })
    .join('');
}

const card = (t, lang) => {
  const copy = PAGE_COPY[lang];
  const locale = localeOf(lang);
  const popular = popularTemplatesFor(lang);
  return `
  <article class="card" data-category="${t.category}">
    ${popular.includes(t.id) ? `<span class="badge">${copy.popular}</span>` : ''}
    <div class="card-art">${renderInvite(t, makeInviteData(t, undefined, lang), { decorative: true, locale })}</div>
    <div class="card-body">
      <div>
        <h3><a class="card-link" href="${editorUrl(t.id, lang)}">${t.name}</a></h3>
        <p>${categoryLabel(t.category, lang)}. ${t.tagline}</p>
      </div>
      <span class="card-go" aria-hidden="true"><svg class="icon"><use href="#i-arrow"/></svg></span>
    </div>
  </article>`;
};

// One filter group of the template feed: a heading and a row of buttons, each with the value it filters by in
// data-value. The All button starts pressed, and feed.js slides the capsule behind the pressed button.
const feedGroup = (filter, title, options) => `
  <div class="feed-group" role="group" aria-labelledby="feed-${filter}">
    <h2 class="feed-group-title" id="feed-${filter}">${title}</h2>
    <div class="feed-options" data-filter="${filter}">
      <span class="feed-capsule" aria-hidden="true"></span>
      ${options.map(({ value, label, swatch }) => `<button class="feed-option" type="button" data-value="${value}" aria-pressed="${value === 'all'}">${swatch ? '<span class="feed-swatch"></span>' : ''}${label}</button>`).join('')}
    </div>
  </div>`;

// The template feed: the occasion, style and color filters, the match count and one card per template of the page's
// language. Each card names its filter values in data attributes for feed.js, which also draws the invitation into
// the card's empty art box. The art box shimmers until then.
const feed = (file) => {
  const lang = fileLang(file);
  const copy = UI[lang].templateFeed;
  const templates = templatesFor(lang);
  const all = { value: 'all', label: copy.all };
  const cards = templates.map(
    (t) => `
    <li class="feed-card" data-category="${t.category}" data-style="${t.style}" data-color="${t.color}">
      <div class="feed-mat"><span class="feed-envelope" aria-hidden="true"></span><div class="feed-art" data-template="${t.id}"></div></div>
      <h2 class="feed-name"><a class="feed-link" href="${templatePreviewUrl(t.id, lang)}">${t.name}</a></h2>
      <p class="feed-occasion">${categoryLabel(t.category, lang)}</p>
      <p class="feed-tags"><span class="feed-tag">${STYLE_LABELS[lang][t.style]}</span><span class="feed-tag">${COLOR_LABELS[lang][t.color]}</span></p>
    </li>`,
  );
  return `
  <aside class="feed-filters" aria-labelledby="feed-filters-title">
    <p class="feed-filters-title" id="feed-filters-title">${copy.filters}</p>
    ${feedGroup('occasion', copy.occasion, [all, ...categoriesFor(lang).map((c) => ({ value: c, label: categoryLabel(c, lang) }))])}
    ${feedGroup('style', copy.style, [all, ...TEMPLATE_STYLES.map((s) => ({ value: s, label: STYLE_LABELS[lang][s] }))])}
    ${feedGroup('color', copy.color, [all, ...TEMPLATE_COLORS.map((c) => ({ value: c, label: COLOR_LABELS[lang][c], swatch: true }))])}
  </aside>
  <div class="feed-results">
    <p class="feed-count" id="feedCount" role="status">${copy.count(templates.length)}</p>
    <ul class="feed-grid" id="feedGrid" role="list">${cards.join('')}</ul>
    <div class="feed-empty" id="feedEmpty" hidden>
      <p>${copy.none}</p>
      <button class="btn btn-ghost" type="button" id="feedClear">${copy.clear}</button>
    </div>
  </div>`;
};

// Footer links are root-relative so 404.html and nested /ro/ pages link cleanly to the same destinations.
const footer = (lang) => {
  const copy = PAGE_COPY[lang];
  const categories = categoriesFor(lang);
  const occasions = OCCASIONS_BY_LANG[lang];
  return `
  <footer class="site-footer">
    <p class="footer-tagline">${copy.footerTagline}</p>
    <nav class="footer-nav" aria-label="${copy.footerNavLabel}">
      <div class="footer-group">
        <p class="footer-title">${copy.footerOccasions}</p>
        ${categories.map((c) => `<a href="${canonicalPath(occasions[c].file)}">${occasions[c].heading}</a>`).join('')}
        <a href="${copy.footerTemplates.href}">${copy.footerTemplates.label}</a>
      </div>
      <div class="footer-group">
        <p class="footer-title">${copy.footerGuides}</p>
        ${copy.footerGuideLinks.map(({ href, label }) => `<a href="${href}">${label}</a>`).join('\n')}
      </div>
      <div class="footer-group">
        <p class="footer-title">${copy.footerSite}</p>
        <a href="${copy.footerHome.href}">${copy.footerHome.label}</a>
        <a href="${copy.footerEditor.href}">${copy.footerEditor.label}</a>
        <a href="${copy.footerAbout.href}">${copy.footerAbout.label}</a>
        <a href="${copy.footerHelp.href}">${copy.footerHelp.label}</a>
        <a href="${copy.footerPrivacy.href}">${copy.footerPrivacy.label}</a>
        <a href="${copy.footerTerms.href}">${copy.footerTerms.label}</a>
        <a href="mailto:${CONTACT}">${copy.footerContact}</a>
        <a href="${copy.footerLang.href}" hreflang="${copy.footerLang.lang}" lang="${copy.footerLang.lang}">${copy.footerLang.label}</a>
      </div>
    </nav>
  </footer>`;
};

// The envelope logo is a rounded envelope in terracotta with a sage leaf seal where the flap closes.
const LOGO = `<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
  <rect x="3.5" y="9" width="33" height="23" rx="4" fill="#FBEFE7" stroke="#A9524C" stroke-width="2" />
  <path d="M5 11.5l15 10.5 15-10.5" fill="none" stroke="#A9524C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M20 17.2c3.6 1.6 4.6 5.6 0 9.6-4.6-4-3.6-8 0-9.6z" fill="#5B7A52" />
  <path d="M20 19.4v6" stroke="#FBEFE7" stroke-width="1.1" stroke-linecap="round" />
</svg>`;

// The person icon of the account entry, inline for the same reason as the pen icon.
const PERSON = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>`;

// The names of the site's languages, each written in its own language.
const LANGUAGE_NAMES = { en: 'English', ro: 'Română' };

// The language sheet that the language chip opens: one option for each language, the page's own checked. The other
// option's value is the page in that language, which Apply opens; the page's own option has an empty value.
const languageSheet = (file) => {
  const lang = fileLang(file);
  const copy = PAGE_COPY[lang].langSheet;
  const option = (code) => `
    <label class="lang-option" lang="${code}">
      <input type="radio" name="language" value="${code === lang ? '' : languageSwitchHref(file)}"${code === lang ? ' checked' : ''} />
      <span class="lang-code" aria-hidden="true">${code.toUpperCase()}</span>
      <span class="lang-name">${LANGUAGE_NAMES[code]}</span>
    </label>`;
  return `
  <dialog class="lang-sheet" id="langSheet" aria-labelledby="langSheetTitle">
    <form class="lang-sheet-form" method="dialog">
      <span class="lang-sheet-handle" aria-hidden="true"></span>
      <button class="lang-sheet-close" type="submit" value="cancel" aria-label="${copy.close}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      <h2 class="lang-sheet-title" id="langSheetTitle">${copy.title}</h2>
      <p class="lang-sheet-lead">${copy.lead}</p>
      <fieldset class="lang-options">
        <legend class="visually-hidden">${copy.title}</legend>
        ${Object.keys(LANGUAGE_NAMES).map(option).join('')}
      </fieldset>
      <div class="lang-sheet-actions">
        <button class="btn btn-ghost" type="submit" value="cancel">${copy.cancel}</button>
        <button class="btn btn-primary" type="submit" value="apply">${copy.apply}</button>
      </div>
    </form>
  </dialog>`;
};

// Every page has this site header with the logo, the main links, the language chip, the account entry and Make your
// own. Its icons are inline, because pages without icons.js show the header too. The account entry is the Sign in
// link, or the account menu that site-header.js shows in its place to a signed-in host. site-header.js also shrinks
// the header on scroll, and opens the language sheet from the language chip, which without scripts links to the page
// in the other language.
const header = (file) => {
  const lang = fileLang(file);
  const copy = PAGE_COPY[lang];
  return `
  <header class="site-header">
    <div class="header-bar">
      <a class="brand" href="${copy.footerHome.href}" aria-label="${copy.brandLabel}">${LOGO}<span class="brand-name">Petalpost</span></a>
      <nav class="nav" aria-label="${copy.navLabel}">
        ${copy.navLinks.map(({ href, label }) => `<a class="nav-link" href="${href}">${label}</a>`).join('')}
      </nav>
      <div class="header-actions">
        <a class="pill pill-lang" href="${languageSwitchHref(file)}" hreflang="${copy.switchLang}" lang="${copy.switchLang}" aria-label="${copy.switchLabel}">${copy.switchShort}</a>
        <a class="pill pill-account" href="${copy.signIn.href}" data-account-sign-in>${PERSON}<span class="account-label">${copy.signIn.label}</span></a>
        <details class="account-menu" data-account-menu hidden>
          <summary class="pill pill-account">${PERSON}<span class="account-label">${copy.account}</span></summary>
          <div class="account-panel">
            <p class="account-email" data-account-email></p>
            <a class="account-link" href="${copy.myInvitations.href}">${copy.myInvitations.label}</a>
            <a class="account-link" href="${copy.settings.href}">${copy.settings.label}</a>
            <button class="btn btn-small btn-ghost" type="button" data-account-sign-out>${copy.signOut}</button>
          </div>
        </details>
        <a class="pill pill-cta" href="${copy.editorHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg><span class="cta-label">${copy.makeYourOwn}</span></a>
      </div>
    </div>
  </header>${languageSheet(file)}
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
  directory: occasionDirectory,
  footer: (file) => footer(fileLang(file)),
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
  const suite = suiteOf(category);
  const example = occasionExample(suite, templates[0], lang);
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
    <link rel="stylesheet" href="/css/styles.css" />
  </head>
  <body>
    <a class="skip-link" href="#main">${copy.skip}</a>
    <!-- generated:header -->${header(o.file)}<!-- /generated:header -->
    <main id="main">
      <section class="section" aria-labelledby="occasion-title">
        <div class="section-head">
          <div>
            <h1 id="occasion-title">${o.heading}</h1>
            <p>${o.lead}</p>
          </div>
          <a class="btn btn-primary" href="${editorUrl(templates[0].id, lang)}"><svg class="icon"><use href="#i-pen" /></svg>${copy.startInvite}</a>
        </div>
        <div class="occasion-suite occasion-suite--${suite}">
          ${example}
          <div class="gallery">${templates.map((t) => card(t, lang)).join('')}</div>
        </div>
      </section>
      <div class="prose occasion-guide">${o.sections.map(guideSection).join('')}</div>
      <section class="section" aria-labelledby="more-title">
        <div class="section-head">
          <div>
            <h2 id="more-title">${copy.moreOccasions}</h2>
            <p>${copy.moreLead}</p>
          </div>
        </div>
        <div class="chips">${occasionLinks(others, lang)}</div>
      </section>
    </main>
    <!-- generated:footer -->${footer(lang)}<!-- /generated:footer -->
    <script type="module" src="/js/occasion.js"></script>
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
