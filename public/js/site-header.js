// Browser-only module that every page loads from its generated header region in scripts/pages.js. It opens the drawer
// from the menu button and closes the header's drop-downs on a press outside them or Escape.
// When localStorage holds SIGNED_IN_KEY, which account.js sets at sign-in, the header asks /api/account for the
// signed-in host and shows the account menu with their email address in place of the Sign in link. A signed-out
// answer removes the key. Without the key the page makes no request, so a visitor without an account sends none.
import { SIGNED_IN_KEY, storage } from './session.js';

const header = document.querySelector('header.site');
const drawer = /** @type {HTMLDialogElement} */ (document.getElementById('menu'));
const drops = /** @type {HTMLDetailsElement[]} */ ([...header.querySelectorAll('.drop')]);

header.querySelector('[data-act="menu"]').addEventListener('click', () => drawer.showModal());
drawer.addEventListener('click', (e) => {
  const target = /** @type {Element} */ (e.target);
  // A link to a part of this page leaves the drawer behind, so it closes too.
  if (target === drawer || target.closest('a, [data-act="close-menu"]')) drawer.close();
});
document.addEventListener('click', (e) => {
  const target = /** @type {Element} */ (e.target);
  for (const drop of drops) if (!drop.contains(target) || target.closest('.drop a')) drop.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const drop of drops) {
    if (!drop.open) continue;
    drop.open = false;
    drop.querySelector('summary').focus();
  }
});

async function showAccount() {
  const store = storage();
  if (store?.getItem(SIGNED_IN_KEY) !== '1') return;
  const response = await fetch('/api/account').catch(() => null);
  if (response?.status === 401) store.removeItem(SIGNED_IN_KEY);
  if (!response?.ok) return;
  const { email } = await response.json();
  header.querySelector('[data-account-email]').textContent = email;
  for (const link of document.querySelectorAll('[data-account-sign-in]')) link.toggleAttribute('hidden', true);
  for (const entry of document.querySelectorAll('[data-account-menu], [data-account-settings]')) {
    entry.toggleAttribute('hidden', false);
  }
  header.querySelector('[data-account-sign-out]').addEventListener('click', async () => {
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
