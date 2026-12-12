// The home page hero, from desktop screen 01: three botanical invitation cards fanned out in front of an open kraft
// envelope, with a reply card at their side. The buttons and horizontal swipes rotate the cards.
// The fan opens once on cubic-bezier(0.16, 1, 0.3, 1), and on a desktop with a mouse the
// envelope and the cards drift with the cursor at two depths. Touch screens and reduced motion keep them still.
import { springEasing } from './spring.js';
import './icons.js';
import './language-banner.js';
import { localeOf, normalizeLang } from './i18n.js';
import { HERO_FAN, getTemplate, renderInvite } from './templates.js';
import { mountInvites } from './mount.js';
import { makeInviteData } from './invite.js';
import { animate } from './motion.js';

const lang = normalizeLang(document.documentElement.lang);
const locale = lang === 'ro' ? localeOf('ro') : undefined;

// The open kraft envelope behind the cards, its raised flap lined with a pale botanical print.
const ENVELOPE = `<svg viewBox="0 0 320 300" aria-hidden="true">
  <defs><pattern id="hero-liner" patternUnits="userSpaceOnUse" width="44" height="44">
    <rect width="44" height="44" fill="#F7F0E3"/>
    <path d="M6 38C14 28 20 20 34 8" fill="none" stroke="#B9A06A" stroke-width="1"/>
    <g fill="#9DB08F"><ellipse cx="14" cy="28" rx="6" ry="2.4" transform="rotate(-40 14 28)"/>
    <ellipse cx="22" cy="24" rx="6" ry="2.4" transform="rotate(30 22 24)"/>
    <ellipse cx="26" cy="14" rx="5" ry="2" transform="rotate(-45 26 14)"/></g>
    <circle cx="36" cy="34" r="1.6" fill="#C4A35A"/></pattern></defs>
  <path d="M18 128 160 14l142 114Z" fill="#D6C09B" stroke="#C2A97F" stroke-width="2" stroke-linejoin="round"/>
  <path d="M36 126 160 28l124 98Z" fill="url(#hero-liner)"/>
  <rect x="18" y="126" width="284" height="160" rx="10" fill="#D6C09B" stroke="#C2A97F" stroke-width="2"/>
  <rect x="30" y="128" width="260" height="70" fill="url(#hero-liner)"/>
  <path d="M20 134 160 222l140-88v144a8 8 0 0 1-8 8H28a8 8 0 0 1-8-8z" fill="#D6C09B"/>
  <path d="M20 134 160 222l140-88" fill="none" stroke="#C2A97F" stroke-width="2" stroke-linejoin="round"/>
  <path d="M20 284 128 196M300 284 192 196" stroke="#C2A97F" stroke-width="2"/>
</svg>`;

const fan = /** @type {HTMLElement} */ (document.getElementById('heroFan'));
const cards = document.getElementById('heroCards');
document.getElementById('heroEnvelope').innerHTML = ENVELOPE;
mountInvites(
  cards,
  HERO_FAN[lang]
    .map((id) => getTemplate(id, lang))
    .map(
      (t, i) =>
        `<div class="hero-fan-card" data-fan="${i}">${renderInvite(t, makeInviteData(t, undefined, lang), { decorative: true, locale })}</div>`,
    )
    .join(''),
);

// The cards rise into their places one after another, front card last. composite: 'add' keeps each card's own tilt.
[...cards.children].forEach((card, i) =>
  animate(
    [card],
    [
      { transform: 'translateY(32px) scale(0.94)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 900, delay: i * 120, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards', composite: 'add' },
  ),
);

// Move each card to its new slot, keeping the visible invitation and its announced name in sync.
const spring = springEasing({ mass: 1, stiffness: 180, damping: 25 });
const stack = Array.from(cards.querySelectorAll('.hero-fan-card'));
const current = document.getElementById('fanCurrent');
function announce() {
  const index = stack.findIndex((card) => card.getAttribute('data-fan') === '2');
  current.textContent = getTemplate(HERO_FAN[lang][index], lang).name;
}
function rotateFan(direction) {
  for (const card of stack) {
    const slot = Number(card.getAttribute('data-fan'));
    card.setAttribute('data-fan', String((slot - direction + stack.length) % stack.length));
    animate(
      [card],
      [
        { translate: direction * 38 + '% 0', transform: 'rotate(-3deg) scale(0.95)' },
        { translate: '0 0', transform: 'none' },
      ],
      { ...spring, composite: 'add' },
    );
  }
  announce();
}
announce();
document.getElementById('fanPrev').addEventListener('click', () => rotateFan(-1));
document.getElementById('fanNext').addEventListener('click', () => rotateFan(1));

let start;
fan.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  fan.setPointerCapture(e.pointerId);
  start = e;
});
fan.addEventListener('pointerup', (e) => {
  if (start?.pointerId !== e.pointerId) return;
  const dx = e.clientX - start.clientX;
  const dy = e.clientY - start.clientY;
  start = null;
  if (Math.abs(dx) > Math.max(40, Math.abs(dy))) rotateFan(dx < 0 ? 1 : -1);
});
fan.addEventListener('pointercancel', () => {
  start = null;
});

const hero = /** @type {HTMLElement} */ (document.querySelector('.hero'));
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
hero.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !mouse.matches || reduced.matches) return;
  const box = fan.getBoundingClientRect();
  const clamp = (n) => Math.max(-1, Math.min(1, n)).toFixed(3);
  fan.style.setProperty('--px', clamp(((e.clientX - box.left) / box.width) * 2 - 1));
  fan.style.setProperty('--py', clamp(((e.clientY - box.top) / box.height) * 2 - 1));
});
hero.addEventListener('pointerleave', () => {
  fan.style.setProperty('--px', '0');
  fan.style.setProperty('--py', '0');
});
