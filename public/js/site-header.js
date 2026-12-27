import { SIGNED_IN_KEY, storage } from './session.js';

const header = document.querySelector('header.site');
const drawer = document.getElementById('menu');
const drops = [...header.querySelectorAll('.drop')];

header.querySelector('[data-act="menu"]').addEventListener('click', () => drawer.showModal());
drawer.addEventListener('click', (e) => {
  const target = e.target;
  if (!(target instanceof Element)) return;

  if (target === drawer || target.closest('a, [data-act="close-menu"]')) drawer.close();
});
document.addEventListener('click', (e) => {
  const target = e.target;
  if (!(target instanceof Element)) return;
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
