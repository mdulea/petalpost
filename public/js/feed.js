// Entry module of the template feed, templates.html and ro/modele.html. scripts/pages.js renders the filters and the
// cards, so crawlers read every template without this script. It draws each card's invitation into the card's art box,
// which shimmers until then. A pressed filter button narrows the cards to those that match every group, updates the
// match count and slides its group's capsule behind it on the motion sheet's spring. Under reduced motion
// css/styles.css drops the capsule transition and the shimmer, and motion.js plays no animation.
import './language-banner.js';
import { UI, localeOf, normalizeLang } from './i18n.js';
import { makeInviteData } from './invite.js';
import { mountInvites } from './mount.js';
import { animate } from './motion.js';
import { springEasing } from './carousel.js';
import { getTemplate, matchesFilters, renderInvite } from './templates.js';

// The filter capsule spring from the motion sheet: mass 1.0, tension 180, friction 20.
const FILTER_SPRING = { mass: 1, stiffness: 180, damping: 20 };

const lang = normalizeLang(document.documentElement.lang);
const copy = UI[lang].templateFeed;
const locale = localeOf(lang);

for (const box of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.feed-art'))) {
  const template = getTemplate(box.dataset.template, lang);
  mountInvites(box, renderInvite(template, makeInviteData(template, undefined, lang), { decorative: true, locale }));
}

const panel = /** @type {HTMLElement} */ (document.querySelector('.feed-filters'));
const rows = /** @type {HTMLElement[]} */ ([...panel.querySelectorAll('.feed-options')]);
const cards = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.feed-card')]);
const count = document.getElementById('feedCount');
const empty = document.getElementById('feedEmpty');
const filters = { occasion: 'all', style: 'all', color: 'all' };

const spring = springEasing(FILTER_SPRING);
if (CSS.supports('transition-timing-function', spring.easing)) {
  panel.style.setProperty('--spring', spring.easing);
  panel.style.setProperty('--spring-duration', `${spring.duration}ms`);
}

// Moves the row's capsule over its pressed button. instant skips the transition, for the first layout and resizes.
function placeCapsule(row, instant) {
  const capsule = /** @type {HTMLElement} */ (row.querySelector('.feed-capsule'));
  const pressed = /** @type {HTMLElement} */ (row.querySelector('[aria-pressed="true"]'));
  capsule.toggleAttribute('data-instant', instant);
  capsule.style.translate = `${pressed.offsetLeft}px ${pressed.offsetTop}px`;
  capsule.style.width = `${pressed.offsetWidth}px`;
  capsule.style.height = `${pressed.offsetHeight}px`;
}

// A row's buttons change size when the fonts load or the window narrows, so the capsule follows them at once.
const resized = new ResizeObserver(() => rows.forEach((row) => placeCapsule(row, true)));
for (const row of rows) {
  row.dataset.capsule = '';
  for (const button of row.querySelectorAll('.feed-option')) resized.observe(button);
}

// Presses the button of value in the row and moves its capsule there.
function press(row, value) {
  filters[row.dataset.filter] = value;
  row
    .querySelectorAll('.feed-option')
    .forEach((/** @type {HTMLElement} */ b) => b.setAttribute('aria-pressed', String(b.dataset.value === value)));
  placeCapsule(row, false);
}

// Shows the cards that match every filter, which fade in and rise 8px over 200ms, and counts them.
function showMatches() {
  const shown = cards.filter((card) => {
    const { occasion, style, color } = card.dataset;
    card.hidden = !matchesFilters({ category: occasion, style, color }, filters);
    return !card.hidden;
  });
  count.textContent = copy.count(shown.length);
  empty.hidden = shown.length > 0;
  animate(
    shown,
    [
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 200, easing: 'ease-out' },
  );
}

panel.addEventListener('click', (e) => {
  const button = /** @type {HTMLElement} */ (/** @type {Element} */ (e.target).closest('.feed-option'));
  if (!button || button.getAttribute('aria-pressed') === 'true') return;
  press(button.parentElement, button.dataset.value);
  showMatches();
});

document.getElementById('feedClear').addEventListener('click', () => {
  rows.forEach((row) => press(row, 'all'));
  showMatches();
});
