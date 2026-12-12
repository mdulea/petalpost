// Entry module of the guides. On top of page.js, "Copy wording to editor" copies the guide's sample lines, one
// [data-field] element for each text field, into the editor draft through copyWording in invite.js and opens the
// editor, which starts a draft from the sample's data-template when the browser has none.
import './page.js';
import { normalizeLang } from './i18n.js';
import { copyWording } from './invite.js';

const lang = normalizeLang(document.documentElement.lang);
const sample = document.getElementById('guideSample');

// Reading localStorage throws when the browser blocks storage; copyWording then puts the draft in the editor link.
let storage;
try {
  storage = localStorage;
} catch {
  storage = null;
}

document.getElementById('copyWording').addEventListener('click', () => {
  const wording = Object.fromEntries(
    [...sample.querySelectorAll('[data-field]')].map((line) => [
      /** @type {HTMLElement} */ (line).dataset.field,
      line.textContent.trim(),
    ]),
  );
  location.assign(copyWording(storage, wording, sample.dataset.template, lang));
});
