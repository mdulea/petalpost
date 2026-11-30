// Browser-only module that every page loads from its generated header region in scripts/pages.js. The header gets
// data-scrolled once the page scrolls past 60px, and css/styles.css then shrinks it with transforms alone, so the
// content below never moves. Under reduced motion the header changes size without a transition.
// When localStorage holds SIGNED_IN_KEY, which account.js sets at sign-in, the header asks /api/account for the
// signed-in host and shows the account menu with their email address in place of the Sign in link. A signed-out
// answer removes the key. Without the key the page makes no request, so a visitor without an account sends none.
// A page that needs the account, such as the editor when a signed-out host publishes, calls leaveFor with the sign-in
// or the email confirmation page; account.js goes back to the stored page after the host signs in, or confirms the
// email address while signed in.
// A plain click on the language chip opens the language sheet in place of following the chip's link: a modal on wider
// screens and a bottom sheet up to 560px, which springs open. Apply with the other language checked opens the page in
// that language; Cancel, the close button, Escape and a click outside the sheet close it.
import { springEasing } from './carousel.js';
import { animate } from './motion.js';

export const SIGNED_IN_KEY = 'petalpost.signedIn';
const RETURN_KEY = 'petalpost.returnTo';
const SHRINK_AFTER = 60;
// The sheet's spring: stiff and slightly underdamped, so the sheet overshoots a little and settles in about 0.4s.
const SHEET_SPRING = springEasing({ mass: 1, stiffness: 300, damping: 24 });
const BOTTOM_SHEET = '(max-width: 560px)';

const header = document.querySelector('.site-header');
let queued = false;

function update() {
  queued = false;
  header.toggleAttribute('data-scrolled', scrollY > SHRINK_AFTER);
}

addEventListener(
  'scroll',
  () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  },
  { passive: true },
);
update();

// Reading localStorage throws when the browser blocks storage; the header then shows Sign in.
function storage() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

// Stores path, by default the current page, as the page to return to, and opens target.
export function leaveFor(target, path = `${location.pathname}${location.hash}`) {
  try {
    storage()?.setItem(RETURN_KEY, path);
  } catch {
    // Without storage the account pages go home.
  }
  location.assign(target);
}

// The stored page to return to, which it removes, or null. Only a path of this site counts.
export function takeReturn() {
  const store = storage();
  const path = store?.getItem(RETURN_KEY) ?? null;
  store?.removeItem(RETURN_KEY);
  return path && /^\/(?![/\\])/.test(path) ? path : null;
}

const sheet = /** @type {HTMLDialogElement} */ (document.getElementById('langSheet'));

function openLanguageSheet() {
  /** @type {HTMLInputElement} */ (sheet.querySelector('input[value=""]')).checked = true;
  sheet.showModal();
  const from = matchMedia(BOTTOM_SHEET).matches ? 'translateY(100%)' : 'translateY(32px) scale(0.94)';
  animate([sheet], [{ transform: from }, { transform: 'none' }], SHEET_SPRING);
}

/** @type {HTMLAnchorElement} */ (header.querySelector('.pill-lang')).addEventListener('click', (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openLanguageSheet();
});
sheet.addEventListener('click', (event) => {
  if (event.target === sheet) sheet.close('cancel');
});
sheet.addEventListener('close', () => {
  const target = /** @type {HTMLInputElement} */ (sheet.querySelector('input:checked')).value;
  if (sheet.returnValue === 'apply' && target) location.assign(target);
});

async function showAccount() {
  const store = storage();
  if (store?.getItem(SIGNED_IN_KEY) !== '1') return;
  const response = await fetch('/api/account').catch(() => null);
  if (response?.status === 401) store.removeItem(SIGNED_IN_KEY);
  if (!response?.ok) return;
  const { email } = await response.json();
  const menu = /** @type {HTMLDetailsElement} */ (header.querySelector('[data-account-menu]'));
  header.querySelector('[data-account-email]').textContent = email;
  /** @type {HTMLAnchorElement} */ (header.querySelector('[data-account-sign-in]')).hidden = true;
  menu.hidden = false;
  menu.querySelector('[data-account-sign-out]').addEventListener('click', async () => {
    const signedOut = await fetch('/api/account/sign-out', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    if (!signedOut?.ok) return;
    store.removeItem(SIGNED_IN_KEY);
    location.assign(header.querySelector('.brand').getAttribute('href'));
  });
}
showAccount();
