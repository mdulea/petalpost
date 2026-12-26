// The home page hero: the arrows turn through the FEATURED designs, each on its own tabletop, and "Open example" and
// "Create invitation" follow the design on show. gallery.js opens the designs.
import './language-banner.js';
import { paintCard } from './card.js';
import { renderSuite, tableStyle } from './envelope.js';
import './gallery.js';
import { normalizeLang } from './i18n.js';
import { editorUrl, makeInviteData } from './invite.js';
import { FEATURED, getTemplate } from './templates.js';

const lang = normalizeLang(document.documentElement.lang);
const hero = document.getElementById('hero');
let index = 0;

async function showFeature(step) {
  index = (index + step + FEATURED.length) % FEATURED.length;
  const template = getTemplate(FEATURED[index], lang);
  const sample = makeInviteData(template, undefined, lang);
  const scene = document.createElement('button');
  scene.type = 'button';
  scene.className = 'heroImage';
  scene.dataset.act = 'detail';
  scene.dataset.value = template.id;
  scene.setAttribute('aria-label', template.name);
  scene.innerHTML = renderSuite(template, sample, { lang });
  await paintCard(scene.querySelector('canvas'), template, sample, { resolution: 900 });
  // A later press took over while the artwork loaded.
  if (template.id !== FEATURED[index]) return;
  hero.querySelector('.heroImage').replaceWith(scene);
  hero.style.cssText = tableStyle(template);
  hero.querySelector('.heroSwitch span').textContent = template.name;
  /** @type {HTMLElement} */ (hero.querySelector('.cta [data-act="sample"]')).dataset.value = template.id;
  for (const link of /** @type {NodeListOf<HTMLAnchorElement>} */ (document.querySelectorAll('[data-create]'))) {
    link.href = editorUrl(template.id, lang).replace(/^editor/, '/editor');
  }
}

for (const button of /** @type {NodeListOf<HTMLElement>} */ (hero.querySelectorAll('[data-act="feature"]'))) {
  button.addEventListener('click', () => showFeature(Number(button.dataset.value)));
}
