// Fails when a host cannot reset a forgotten password or use the account settings page. Checks: the sign-in page
// links the reset page, whose emailed link opens a new password form that leaves no token in the address bar and
// whose new password signs in; a signed-out visitor of the settings page goes to the sign-in page; on the settings page
// a host sees the address, asks for a new address and confirms it through the emailed link, changes the password,
// downloads the data as petalpost-account.json and signs out everywhere; deleting the account asks for the password
// and a confirmation and goes home; the Romanian page shows Romanian messages; the button of an account form stays
// disabled until the page script runs, so the form never submits its email address in the address bar.
// The local server records each email in its capture outbox, which the tests read through /api/outbox.
// Run: pnpm test:browser tests/account-settings.spec.js
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { PASSWORD, emailLink, freshEmail, signIn, watch } from './browser-setup.js';

const NEW_PASSWORD = 'quince ribbon 81';

// The status of a sign-in through the API from request, a context without the page's cookies, so the page's own
// session stays open.
async function signInStatus(request, email, password) {
  const { origin } = new URL(test.info().project.use.baseURL);
  return (await request.post('/api/account/sign-in', { data: { email, password }, headers: { origin } })).status();
}

test('an account form stays disabled until its script runs', async ({ page }) => {
  await page.route('**/js/account.js', (route) => route.abort());
  await page.goto('reset-password.html');
  await expect(page.getByRole('button', { name: 'Send a reset link' })).toBeDisabled();
  await page.unroute('**/js/account.js');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Send a reset link' })).toBeEnabled();
});

test('a host who forgot the password sets a new one through the emailed link', async ({ page, request }) => {
  const problems = watch(page);
  const email = await signIn(page);
  await page.goto('sign-in.html');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL(/\/reset-password\.html$/);
  // The URL changes before account.js attaches the submit handler, and a submit without it reloads the page. The load
  // event comes after the page's module scripts run.
  await page.waitForLoadState('load');
  await page.fill('#accountEmail', email);
  await page.getByRole('button', { name: 'Send a reset link' }).click();
  await expect(page.locator('#accountStatus')).toHaveText(
    `If ${email} has a Petalpost account, we sent a link to it. The link works for 1 hour.`,
  );

  // The link differs from the open page only after #, so a direct goto would not load the page again.
  await page.goto('about:blank');
  await page.goto(await emailLink(page, email));
  await expect(page.locator('#accountLead')).toHaveText('Choose a new password of at least 10 characters.');
  expect(new URL(page.url()).hash).toBe('');
  await page.fill('#accountPassword', NEW_PASSWORD);
  await page.getByRole('button', { name: 'Save the new password' }).click();
  await expect(page.locator('#accountStatus')).toHaveText('Your password is changed. Sign in with the new password.');
  expect(await signInStatus(request, email, PASSWORD)).toBe(401);
  expect(await signInStatus(request, email, NEW_PASSWORD)).toBe(200);
  expect(problems).toEqual([]);
});

test('a signed-out visitor of the settings page goes to the sign-in page', async ({ page }) => {
  const problems = watch(page);
  await page.goto('account-settings.html');
  await expect(page).toHaveURL(/\/sign-in\.html$/);
  expect(problems).toEqual([]);
});

test('a host changes the email address and the password, downloads the data and signs out everywhere', async ({
  page,
  request,
}) => {
  const problems = watch(page);
  const email = await signIn(page);
  await page.goto('account-settings.html');
  await expect(page.locator('[data-account-current]')).toHaveText(email);

  const next = freshEmail();
  await page.fill('#newEmail', next);
  await page.fill('#emailPassword', PASSWORD);
  await page.getByRole('button', { name: 'Send a confirmation link' }).click();
  await expect(page.locator('#emailForm .status')).toHaveText(
    `We sent a link to ${next}. Your address changes when you open it. The link works for 1 hour.`,
  );
  await page.goto(await emailLink(page, next));
  await expect(page.locator('#accountStatus')).toHaveText('Your email address is confirmed.');
  await page.goto('account-settings.html');
  await expect(page.locator('[data-account-current]')).toHaveText(next);

  await page.fill('#currentPassword', 'not the password');
  await page.fill('#newPassword', NEW_PASSWORD);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.locator('#passwordForm .status')).toHaveText('The password is wrong.');
  await page.fill('#currentPassword', PASSWORD);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.locator('#passwordForm .status')).toHaveText(
    'Your password is changed. Every other device is signed out.',
  );
  expect(await signInStatus(request, next, NEW_PASSWORD)).toBe(200);

  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download my data' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('petalpost-account.json');
  const data = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(data.account.email).toBe(next);

  await page.getByRole('button', { name: 'Sign out everywhere' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect((await page.request.get('/api/account')).status()).toBe(401);
  expect(problems).toEqual([]);
});

test('a host deletes the account in Romanian after the password and a confirmation', async ({ page, request }) => {
  const problems = watch(page);
  const email = await signIn(page);
  await page.goto('ro/setari-cont.html');
  await expect(page.locator('[data-account-current]')).toHaveText(email);
  const remove = page.getByRole('button', { name: 'Șterge contul' });
  page.once('dialog', (dialog) => dialog.accept());
  await page.fill('#deletePassword', 'not the password');
  await remove.click();
  await expect(page.locator('#deleteForm .status')).toHaveText('Parola nu este corectă.');

  await page.fill('#deletePassword', PASSWORD);
  page.once('dialog', (dialog) => dialog.dismiss());
  await remove.click();
  await expect(remove).toBeEnabled();
  await expect(page.locator('[data-account-current]')).toHaveText(email);

  let question = '';
  page.once('dialog', (dialog) => {
    question = dialog.message();
    return dialog.accept();
  });
  await remove.click();
  await expect(page).toHaveURL(/\/ro\/$/);
  expect(question).toBe('Ștergi contul cu toate invitațiile și răspunsurile lor?');
  expect(await signInStatus(request, email, PASSWORD)).toBe(401);
  expect(problems).toEqual([]);
});
