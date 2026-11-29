// Fails when a host cannot sign up, confirm the email address and sign in through the account pages, or the header
// does not follow. Checks: the sign-up page sends an email whose link confirms the address and leaves no token in the
// address bar; the sign-in page signs in and goes home, where the header shows the account menu with the address in
// place of Sign in; Sign out ends the session and the header shows Sign in again; a wrong password shows the API
// message; an unconfirmed host who signs in in Romanian lands on the confirmation page and gets a new link from it.
// The local server records each email in its capture outbox, which the tests read through /api/outbox.
// Run: pnpm test:browser tests/accounts.spec.js
import { expect, test } from '@playwright/test';
import { watch } from './browser-setup.js';

const PASSWORD = 'lilac envelope 42';
const freshEmail = () => `host-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

// The link in the latest email to address.
async function emailLink(page, address) {
  const { messages } = await (await page.request.get('/api/outbox')).json();
  const message = messages.findLast((m) => m.to === address);
  return message.text.match(/https?:\/\/\S+/)[0];
}

async function submit(page, path, email, password) {
  await page.goto(path);
  await page.fill('#accountEmail', email);
  await page.fill('#accountPassword', password);
  await page.locator('#accountForm button[type="submit"]').click();
}

test('a host signs up, confirms the email address, signs in and signs out', async ({ page }) => {
  const problems = watch(page);
  const email = freshEmail();
  await submit(page, 'sign-up.html', email, PASSWORD);
  await expect(page.locator('#accountStatus')).toHaveText(
    `We sent an email to ${email}. Open the link in it to continue.`,
  );
  await expect(page.locator('#accountForm')).toBeHidden();

  await page.goto(await emailLink(page, email));
  await expect(page.locator('#accountStatus')).toHaveText('Your email address is confirmed.');
  expect(new URL(page.url()).hash).toBe('');

  await submit(page, 'sign-in.html', email, PASSWORD);
  await expect(page).toHaveURL(/\/$/);
  const header = page.locator('.site-header');
  await expect(header.getByRole('link', { name: 'Sign in' })).toBeHidden();
  await header.locator('.account-menu summary').click();
  await expect(header.locator('[data-account-email]')).toHaveText(email);

  await header.getByRole('button', { name: 'Sign out' }).click();
  await expect(header.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect(header.locator('.account-menu')).toBeHidden();
  expect((await page.request.get('/api/account')).status()).toBe(401);
  expect(problems).toEqual([]);
});

test('a wrong password shows the sign-in error', async ({ page }) => {
  const problems = watch(page);
  await submit(page, 'sign-in.html', freshEmail(), 'not the password');
  await expect(page.locator('#accountStatus')).toHaveText('The email address or the password is wrong.');
  await expect(page.locator('.site-header').getByRole('link', { name: 'Sign in' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('an unconfirmed host who signs in in Romanian gets a new link from the confirmation page', async ({ page }) => {
  const problems = watch(page);
  const email = freshEmail();
  await submit(page, 'ro/creare-cont.html', email, PASSWORD);
  await expect(page.locator('#accountStatus')).toContainText(email);
  const first = await emailLink(page, email);
  expect(new URL(first).pathname).toBe('/ro/confirmare-email.html');

  await submit(page, 'ro/autentificare.html', email, PASSWORD);
  await expect(page).toHaveURL(/\/ro\/confirmare-email\.html$/);
  await expect(page.locator('#accountStatus')).toContainText(`Deschide linkul din emailul trimis la ${email}.`);
  await page.getByRole('button', { name: 'Trimite un link nou' }).click();
  await expect(page.locator('#accountStatus')).toHaveText(`Am trimis un link nou la ${email}. Funcționează o oră.`);
  const second = await emailLink(page, email);
  expect(second).not.toBe(first);

  // The link differs from the open page only after #, so a direct goto would not load the page again.
  await page.goto('about:blank');
  await page.goto(second);
  await expect(page.locator('#accountStatus')).toHaveText('Adresa de email este confirmată.');
  await expect(page.getByRole('button', { name: 'Trimite un link nou' })).toBeHidden();
  expect(problems).toEqual([]);
});
