// The designs of every gallery: it paints their cards, opens a design's dialog, plays its opening and keeps the
// favorites. Without it each design links to its page, template.html. It runs only in the browser.
import { paintSamples } from './card.js';
import { notify, openDialog } from './dialog.js';
import { renderSuite, tableStyle } from './envelope.js';
import { createFavorites } from './favorites.js';
import { icon } from './glyphs.js';
import { openGuestPreview } from './guest-preview.js';
import { UI, categoryLabel, normalizeLang } from './i18n.js';
import { editorUrl, makeInviteData } from './invite.js';
import { storage } from './session.js';
import { getTemplate } from './templates.js';

const lang = normalizeLang(document.documentElement.lang);
const copy = UI[lang].gallery;
export const favorites = createFavorites(storage());

// The parts of a design's dialog, which template.html shows as a page.
export function detailMarkup(template) {
  const { id } = template;
  const sample = makeInviteData(template, undefined, lang);
  return `<button type="button" class="sheet ${template.color}" data-act="sample" data-value="${id}" style="${tableStyle(template)}" aria-label="${copy.opening}: ${template.name}">${renderSuite(template, sample, { sample: true, lang })}</button>
    <div><p class="kicker">${categoryLabel(template.category, lang)}</p>
      <h2>${template.name}</h2>
      <p>${copy.personalizeHint}</p>
      <a class="btn" href="${editorUrl(id, lang)}">${copy.personalize}</a>
      <button type="button" class="btn outline" data-act="sample" data-value="${id}">${icon('open')}${copy.preview}</button>
      <button type="button" class="favoriteText" data-act="favorite" data-value="${id}">${icon('heart')}${copy.favorite}</button>
    </div>`;
}

/** @param {ParentNode} [root] */
export function showFavorites(root = document) {
  for (const button of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll('[data-act="favorite"]'))) {
    const on = favorites.has(button.dataset.value);
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
  }
}

document.addEventListener('click', (e) => {
  const button = /** @type {HTMLElement} */ (
    /** @type {Element} */ (e.target).closest('[data-act="detail"], [data-act="sample"], [data-act="favorite"]')
  );
  // A click that asks for a new tab follows the design's link.
  if (!button || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const template = getTemplate(button.dataset.value, lang);
  if (button.dataset.act === 'favorite') {
    const added = favorites.toggle(template.id);
    showFavorites();
    notify(added ? copy.favoriteAdded : copy.favoriteRemoved);
    document.dispatchEvent(new CustomEvent('favorites'));
  } else if (button.dataset.act === 'sample') {
    openGuestPreview(template, makeInviteData(template, undefined, lang), { sample: true });
  } else {
    const modal = openDialog(`<div class="detail">${detailMarkup(template)}</div>`, 'designModal', template.name);
    showFavorites(modal);
    paintSamples(modal);
  }
});

paintSamples();
showFavorites();
