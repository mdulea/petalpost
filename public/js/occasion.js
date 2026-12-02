// On narrow occasion pages, the sample invitation opens from its template's default envelope.
import './page.js';
import { sealInitial, templateEnvelope } from './envelope.js';
import { UI, normalizeLang } from './i18n.js';
import { sealCard } from './opening.js';
import { getTemplate } from './templates.js';

const card = document.querySelector('[data-occasion-template]');
const lang = normalizeLang(document.documentElement.lang);
const template = getTemplate(/** @type {HTMLElement} */ (card).dataset.occasionTemplate, lang);
const mobile = matchMedia('(max-width: 720px)');

// The envelope opens once. If the page starts wide, wait until the mobile layout is visible.
function showEnvelope() {
  if (!mobile.matches) return;
  mobile.removeEventListener('change', showEnvelope);
  sealCard(
    card,
    templateEnvelope(template),
    sealInitial(card.querySelector('.invite-title').textContent),
    UI[lang].opening,
    {
      focusOpen: false,
    },
  );
}

mobile.addEventListener('change', showEnvelope);
showEnvelope();
