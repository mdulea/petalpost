// The page's shared dialog and its short notices. It runs only in the browser.
import { icon } from './glyphs.js';
import { UI, normalizeLang } from './i18n.js';

const copy = UI[normalizeLang(document.documentElement.lang)].gallery;

const modal = document.createElement('dialog');
modal.id = 'modal';
const notice = document.createElement('div');
notice.id = 'notice';
notice.setAttribute('role', 'status');
document.body.append(modal, notice);

modal.addEventListener('close', () => {
  document.body.append(notice);
  modal.replaceChildren();
});
modal.addEventListener('click', (e) => {
  const target = /** @type {Element} */ (e.target);
  if (target.closest('[data-act="close"]')) modal.close();
  if (target !== modal) return;
  const box = modal.getBoundingClientRect();
  const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
  if (!inside) modal.close();
});

// Opens html in the dialog under a close button, in place of what it showed, and resolves its element. css names the
// dialog's class, and label its accessible name.
export function openDialog(html, css, label) {
  document.body.append(notice);
  modal.className = css;
  modal.setAttribute('aria-label', label);
  modal.innerHTML = `<button type="button" class="tool close" data-act="close" title="${copy.close}" aria-label="${copy.close}">${icon('x')}</button>${html}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  return modal;
}

export const closeDialog = () => modal.close();

/** @type {ReturnType<typeof setTimeout>} */
let timer;
// Shows text at the bottom of the page for 3 seconds, above an open dialog.
export function notify(text) {
  (modal.open ? modal : document.body).append(notice);
  notice.textContent = text;
  notice.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => notice.classList.remove('show'), 3200);
}
