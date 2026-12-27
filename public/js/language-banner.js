import { normalizeLang, romanianBannerHref } from './i18n.js';

const CLOSED_KEY = 'petalpost:ro-banner-closed';

function storageOrNull() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function isClosed(storage) {
  try {
    return storage?.getItem(CLOSED_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberClosed(storage) {
  try {
    storage?.setItem(CLOSED_KEY, '1');
  } catch {
    return;
  }
}

const storage = storageOrNull();
const href = romanianBannerHref({
  lang: normalizeLang(document.documentElement.lang),
  languages: navigator.languages?.length ? navigator.languages : [navigator.language],
  alternate: document.querySelector('link[rel="alternate"][hreflang="ro"]')?.href ?? null,
  closed: isClosed(storage),
});

const top = document.querySelector('header.site, main.studio');

if (href && top) {
  const banner = document.createElement('aside');
  banner.className = 'lang-banner';
  banner.lang = 'ro';
  banner.setAttribute('aria-label', 'Limba paginii');
  banner.innerHTML = `<p>Această pagină este disponibilă și în română.</p>
    <a class="btn small" href="${href}" hreflang="ro">Deschide în română</a>
    <button class="textLink" type="button">Închide</button>`;
  banner.querySelector('button').addEventListener('click', () => {
    rememberClosed(storage);
    banner.remove();
  });
  top.before(banner);
}
