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
  const target = e.target;
  if (!(target instanceof Element)) return;
  if (target.closest('[data-act="close"]')) modal.close();
  if (target !== modal) return;
  const box = modal.getBoundingClientRect();
  const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
  if (!inside) modal.close();
});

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

let timer;

export function notify(text) {
  (modal.open ? modal : document.body).append(notice);
  notice.textContent = text;
  notice.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => notice.classList.remove('show'), 3200);
}
