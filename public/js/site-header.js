// Browser-only module that every page loads from its generated header region in scripts/pages.js. The header gets
// data-scrolled once the page scrolls past 60px, and css/styles.css then shrinks it with transforms alone, so the
// content below never moves. Under reduced motion the header changes size without a transition.
// When localStorage holds SIGNED_IN_KEY, which account.js sets at sign-in, the header asks /api/account for the
// signed-in host and shows the account menu with their email address in place of the Sign in link. A signed-out
// answer removes the key. Without the key the page makes no request, so a visitor without an account sends none.
export const SIGNED_IN_KEY = 'petalpost.signedIn';
const SHRINK_AFTER = 60;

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
