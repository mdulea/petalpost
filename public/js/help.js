// Entry module of the Help page. On top of page.js, each question's button opens and closes its answer, and
// css/styles.css animates the answer's height over 300ms. The search field shows only the questions whose question and
// answer text hold every word of the search, through matchesSearch in help-search.js, hides a group without a match,
// and announces the number of matches, or the contact hint when none match.
import './page.js';
import { matchesSearch } from './help-search.js';
import { UI, normalizeLang } from './i18n.js';

const copy = UI[normalizeLang(document.documentElement.lang)].help;
const faq = document.getElementById('helpFaq');
const search = /** @type {HTMLInputElement} */ (document.getElementById('helpSearch'));
const matchCount = document.getElementById('helpCount');

for (const button of faq.querySelectorAll('.faq-question button')) {
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    button.closest('.faq-item').toggleAttribute('data-open', open);
  });
}

search.addEventListener('input', () => {
  const query = search.value;
  let shown = 0;
  for (const group of faq.querySelectorAll('.faq-group')) {
    let groupShown = 0;
    for (const item of group.querySelectorAll('.faq-item')) {
      const match = matchesSearch(item.textContent, query);
      /** @type {HTMLElement} */ (item).hidden = !match;
      if (match) groupShown += 1;
    }
    /** @type {HTMLElement} */ (group).hidden = groupShown === 0;
    shown += groupShown;
  }
  matchCount.textContent = !query.trim() ? '' : shown ? copy.count(shown) : copy.none;
});
