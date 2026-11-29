import './icons.js';
import './language-banner.js';
import { UI, categoryLabel, localeOf, normalizeLang } from './i18n.js';
import { categoriesFor, formatDate, renderInvite, templatesFor } from './templates.js';
import { mountInvites } from './mount.js';
import { editorUrl, endInvitation, forgetInvitation, makeInviteData, storedInvitations } from './invite.js';
import { animate, stopMotion } from './motion.js';
import { createClient } from './api-client.js';
import { CAROUSEL_SPRING, SWIPE_THRESHOLD, carouselSlot, springEasing } from './carousel.js';
import { findInvitation, passkeysSupported } from './passkey.js';
import { manageLink, signedInLink } from './rsvp.js';

const lang = normalizeLang(document.documentElement.lang);
const locale = lang === 'ro' ? localeOf('ro') : undefined;
const copy = UI[lang].landing;
const catalog = templatesFor(lang);
const categories = categoriesFor(lang);

// The hero carousel shows the first design of each occasion, with the front card linking to the editor. The cards
// beside it stay inert. Its slots and spring come from carousel.js; css/styles.css places each slot and falls back to
// its own easing where the browser lacks linear().
const carousel = document.getElementById('carousel');
const track = document.getElementById('carouselTrack');
const dots = document.getElementById('carouselDots');
const carouselStatus = document.getElementById('carouselStatus');
const designs = categories.map((c) => catalog.find((t) => t.category === c));
mountInvites(
  track,
  designs
    .map((t) =>
      renderInvite(t, makeInviteData(t, undefined, lang), {
        href: editorUrl(t.id, lang),
        label: copy.useTemplate(t.name),
        locale,
      }),
    )
    .join(''),
);
const slides = /** @type {HTMLElement[]} */ ([...track.children]);
dots.innerHTML = designs.map(() => '<span class="dot"></span>').join('');
const spring = springEasing(CAROUSEL_SPRING);
if (CSS.supports('transition-timing-function', spring.easing)) {
  carousel.style.setProperty('--spring', spring.easing);
  carousel.style.setProperty('--spring-duration', `${spring.duration}ms`);
}
let active = 0;

// Brings the card at index to the front. A move the visitor asked for is announced to screen readers.
function showDesign(index, announce) {
  active = (index + designs.length) % designs.length;
  slides.forEach((slide, i) => {
    const slot = carouselSlot(i, active, designs.length);
    slide.dataset.slot = String(slot);
    slide.inert = slot !== 0;
  });
  [...dots.children].forEach((dot, i) => dot.toggleAttribute('data-active', i === active));
  if (announce) {
    carouselStatus.textContent = copy.carouselStatus(
      active + 1,
      designs.length,
      categoryLabel(designs[active].category, lang),
    );
  }
}
showDesign(0, false);

const prevButton = document.getElementById('carouselPrev');
const nextButton = document.getElementById('carouselNext');
prevButton.hidden = false;
nextButton.hidden = false;
prevButton.addEventListener('click', () => showDesign(active - 1, true));
nextButton.addEventListener('click', () => showDesign(active + 1, true));
carousel.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') showDesign(active - 1, true);
  if (e.key === 'ArrowRight') showDesign(active + 1, true);
});

// A touch or pen drag moves the front card with the finger, and a release past SWIPE_THRESHOLD shows the next or
// previous card. A mouse drag does nothing, so a click on the front card still opens the editor.
let dragStart = null;
track.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') dragStart = e.clientX;
});
track.addEventListener('pointermove', (e) => {
  if (dragStart === null) return;
  const front = slides[active];
  front.dataset.dragging = '';
  front.style.translate = `${Math.max(-SWIPE_THRESHOLD, Math.min(SWIPE_THRESHOLD, e.clientX - dragStart))}px 0`;
});
const endDrag = (e) => {
  if (dragStart === null) return;
  const dx = e.clientX - dragStart;
  dragStart = null;
  const front = slides[active];
  delete front.dataset.dragging;
  front.style.translate = '';
  if (e.type === 'pointerup' && Math.abs(dx) >= SWIPE_THRESHOLD) showDesign(active - Math.sign(dx), true);
};
track.addEventListener('pointerup', endDrag);
track.addEventListener('pointercancel', endDrag);

// On a desktop with a mouse, the envelope and the cards drift with the cursor at two depths. Touch screens and
// reduced motion keep them still.
const hero = /** @type {HTMLElement} */ (document.querySelector('.hero'));
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
hero.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !mouse.matches || reduced.matches) return;
  const box = carousel.getBoundingClientRect();
  const clamp = (n) => Math.max(-1, Math.min(1, n)).toFixed(3);
  carousel.style.setProperty('--px', clamp(((e.clientX - box.left) / box.width) * 2 - 1));
  carousel.style.setProperty('--py', clamp(((e.clientY - box.top) / box.height) * 2 - 1));
});
hero.addEventListener('pointerleave', () => {
  carousel.style.setProperty('--px', '0');
  carousel.style.setProperty('--py', '0');
});

// My invitations lists the management pages this browser opened, and stays hidden while it is empty or storage is
// blocked. Each listed invitation that has not ended is loaded once, and a 404 or 410 marks it as ended. The load
// sends only the invitation id, as the invitation link does.
let storage = null;
try {
  storage = localStorage;
} catch {
  storage = null;
}
const invitationsSection = document.getElementById('invitations');
const invitationList = document.getElementById('invitationList');

// Titles come from published invitations, so every value enters the page as textContent.
function invitationItem({ id, secret, lang: pageLang, title, date, ended }) {
  const name = title || copy.untitled;
  const li = document.createElement('li');
  li.className = 'hosted';
  const heading = document.createElement(ended ? 'strong' : 'a');
  heading.textContent = name;
  if (!ended) /** @type {HTMLAnchorElement} */ (heading).href = manageLink('', id, secret, pageLang);
  const details = document.createElement('span');
  details.textContent = date ? formatDate(date, localeOf(lang)) : '';
  li.append(heading, details);
  if (ended) {
    const status = document.createElement('span');
    status.className = 'hosted-ended';
    status.textContent = copy.ended;
    li.append(status);
  }
  const remove = document.createElement('button');
  remove.className = 'btn btn-ghost btn-small';
  remove.type = 'button';
  remove.textContent = copy.remove;
  remove.setAttribute('aria-label', copy.removeLabel(name));
  remove.addEventListener('click', () => {
    forgetInvitation(storage, id);
    showInvitations();
  });
  li.append(remove);
  return li;
}

function showInvitations() {
  const list = storedInvitations(storage);
  invitationsSection.hidden = list.length === 0;
  invitationList.replaceChildren(...list.map(invitationItem));
  return list;
}

const client = createClient(fetch, { lang });
for (const { id } of showInvitations().filter((e) => !e.ended)) {
  client.loadEvent(id).then((result) => {
    if (result.status !== 404 && result.status !== 410) return;
    endInvitation(storage, id);
    showInvitations();
  });
}

// The gallery cards and occasion links are static HTML from scripts/pages.js, so crawlers read them without this
// script. It adds the occasion filters, which only work with JavaScript.
const gallery = document.getElementById('gallery');
const filters = document.getElementById('filters');
filters.innerHTML = ['All', ...categories]
  .map(
    (c, i) =>
      `<button class="filter" type="button" aria-pressed="${i === 0}" data-filter="${c}">${c === 'All' ? copy.all : categoryLabel(c, lang)}</button>`,
  )
  .join('');

const cards = /** @type {HTMLElement[]} */ ([...gallery.querySelectorAll('.card')]);
let filterClicks = 0;

// The shown cards fade out over 150ms, then the chosen category's cards fade in and rise 8px over 200ms. A later
// filter click cancels both steps, so the gallery always ends on the last category chosen.
async function applyFilter(category) {
  const click = (filterClicks += 1);
  filters
    .querySelectorAll('.filter')
    .forEach((/** @type {HTMLElement} */ b) => b.setAttribute('aria-pressed', String(b.dataset.filter === category)));
  const outgoing = cards.filter((card) => !card.hidden);
  // The outgoing cards keep opacity 0 after the fade until they are hidden or fade back in.
  await animate(outgoing, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
  if (click !== filterClicks) return;
  for (const card of cards) card.hidden = category !== 'All' && card.dataset.category !== category;
  stopMotion(outgoing);
  animate(
    cards.filter((card) => !card.hidden),
    [
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 200, easing: 'ease-out' },
  );
}

filters.addEventListener('click', (e) => {
  const button = /** @type {HTMLElement} */ (/** @type {Element} */ (e.target).closest('.filter'));
  if (button) applyFilter(button.dataset.filter);
});

// "Find my invitations" signs in with a passkey of this site and opens that invitation's management page.
const findButton = /** @type {HTMLButtonElement} */ (document.getElementById('findInvitations'));
findButton.hidden = !passkeysSupported(globalThis);
findButton.addEventListener('click', async () => {
  findButton.disabled = true;
  const result = await findInvitation(client, navigator.credentials, lang);
  findButton.disabled = false;
  document.getElementById('findStatus').textContent = result.message;
  if (result.ok) location.assign(signedInLink(location.origin, result.data.eventId, result.data.token, lang));
});
