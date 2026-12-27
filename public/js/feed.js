// Entry module of the gallery of every design, templates.html and ro/modele.html. scripts/pages.js renders the filters
// and the designs, so crawlers read every template without this script. The occasion pills, the style and color
// selects and the search narrow the designs to those that match them all, and #favorites shows only the favorites.
// The address keeps the occasion, so a reload or a link opens the same list.
import './language-banner.js';
import { favorites } from './gallery.js';
import { UI, normalizeLang } from './i18n.js';
import { getTemplate, matchesFilters, matchesSearch } from './templates.js';

const lang = normalizeLang(document.documentElement.lang);
const copy = UI[lang].templateFeed;
const search = /** @type {HTMLInputElement} */ (document.getElementById('search'));
const selects = /** @type {HTMLSelectElement[]} */ (['style', 'color'].map((id) => document.getElementById(id)));
const pills = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.pill')]);
const designs = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#feedGrid .design')]);
const empty = document.getElementById('feedEmpty');
const favoritesEmpty = document.getElementById('favoritesEmpty');
const heading = document.querySelector('h1');
const wanted = new URLSearchParams(location.search).get('occasion');
const filters = {
  occasion: pills.some((pill) => pill.dataset.value === wanted) ? wanted : 'all',
  style: 'all',
  color: 'all',
};

function show() {
  const liked = location.hash === '#favorites';
  heading.textContent = liked ? copy.favorites : copy.title;
  for (const pill of pills) pill.setAttribute('aria-pressed', String(pill.dataset.value === filters.occasion));
  let shown = 0;
  for (const design of designs) {
    const template = getTemplate(design.dataset.templateId, lang);
    const match =
      matchesFilters(template, filters) &&
      matchesSearch(template, search.value, lang) &&
      (!liked || favorites.has(template.id));
    design.hidden = !match;
    if (match) shown += 1;
  }
  const none = liked && !favorites.list().length;
  document.getElementById('feedCount').textContent = copy.count(shown);
  favoritesEmpty.hidden = !none;
  empty.hidden = shown > 0 || none;
}

for (const pill of pills) {
  pill.addEventListener('click', () => {
    filters.occasion = pill.dataset.value;
    const query = filters.occasion === 'all' ? '' : `?occasion=${encodeURIComponent(filters.occasion)}`;
    history.replaceState(null, '', `${location.pathname}${query}${location.hash}`);
    show();
  });
}
for (const select of selects) {
  select.addEventListener('change', () => {
    filters[select.id] = select.value;
    show();
  });
}
search.addEventListener('input', show);
document.getElementById('feedClear').addEventListener('click', () => {
  Object.assign(filters, { occasion: 'all', style: 'all', color: 'all' });
  for (const select of selects) select.value = 'all';
  search.value = '';
  history.replaceState(null, '', `${location.pathname}${location.hash}`);
  show();
  search.focus();
});
document.addEventListener('favorites', show);
addEventListener('hashchange', show);
show();
