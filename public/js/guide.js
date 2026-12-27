import './page.js';
import { normalizeLang } from './i18n.js';
import { copyWording } from './invite.js';

const lang = normalizeLang(document.documentElement.lang);
const sample = document.getElementById('guideSample');

let storage;
try {
  storage = localStorage;
} catch {
  storage = null;
}

document.getElementById('copyWording').addEventListener('click', () => {
  const wording = Object.fromEntries(
    [...sample.querySelectorAll('[data-field]')].map((line) => [line.dataset.field, line.textContent.trim()]),
  );
  location.assign(copyWording(storage, wording, sample.dataset.template, lang));
});
