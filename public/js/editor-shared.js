import { localeOf } from './i18n.js';
import { eventPreviewMeta } from './invite.js';
import { animate } from './motion.js';

const RISE = [
  { opacity: 0, transform: 'translateY(12px)' },
  { opacity: 1, transform: 'none' },
];

export const canShareLink = typeof navigator.share === 'function';

export async function copyLink(url, copyPrompt, done) {
  try {
    await navigator.clipboard.writeText(url);
    done();
  } catch {
    window.prompt(copyPrompt, url);
  }
}

export async function shareLinkNative(state, lang, copyPrompt, url, onShared, onCopied) {
  const meta = eventPreviewMeta(state.d, localeOf(lang));
  try {
    await navigator.share({ title: meta.title, text: meta.description, url });
    onShared();
  } catch (error) {
    if (error?.name === 'AbortError') return;
    await copyLink(url, copyPrompt, onCopied);
  }
}

export function openPanel(panel) {
  panel.hidden = false;
  animate([panel], RISE, { duration: 250, easing: 'ease-out' });
  panel.focus();
}

export function createLimitAlert() {
  const alert = document.createElement('p');
  alert.className = 'visually-hidden';
  alert.id = 'limitAlert';
  alert.setAttribute('role', 'status');
  document.body.append(alert);
  return alert;
}
