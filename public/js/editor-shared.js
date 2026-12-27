// Shared UI helpers used by both the host editor and the guest view of editor.html / ro/editor.html.
import { localeOf } from './i18n.js';
import { eventPreviewMeta } from './invite.js';
import { animate } from './motion.js';

// Confirmation panels fade in and rise 12px.
const RISE = [
  { opacity: 0, transform: 'translateY(12px)' },
  { opacity: 1, transform: 'none' },
];

export const canShareLink = typeof navigator.share === 'function';

// Copies the link and then calls done, or shows the link in a prompt where the clipboard is blocked.
export async function copyLink(url, copyPrompt, done) {
  try {
    await navigator.clipboard.writeText(url);
    done();
  } catch {
    window.prompt(copyPrompt, url);
  }
}

// Shares a link through the device share sheet, falling back to clipboard copy on non-abort failure.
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

// Confirmation panels fade in, rise 12px over 250ms, and take focus for screen readers and keyboard users.
export function openPanel(panel) {
  panel.hidden = false;
  animate([panel], RISE, { duration: 250, easing: 'ease-out' });
  panel.focus();
}

// Creates and appends the visually hidden live region for character-limit announcements.
export function createLimitAlert() {
  const alert = document.createElement('p');
  alert.className = 'visually-hidden';
  alert.id = 'limitAlert';
  alert.setAttribute('role', 'status');
  document.body.append(alert);
  return alert;
}
