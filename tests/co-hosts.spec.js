// Exercises the Settings tab, the co-host invite, and the receiving account's tracker in separate browsers.
import { expect, test } from '@playwright/test';
import { emailLink, freshEmail, newBrowser, newHost, PASSWORD, publish } from './browser-setup.js';

test('a guest creates an account from a co-host link and can manage the invitation', async ({ browser }) => {
  const owner = await newHost(browser);
  const title = 'Autumn dinner';
  const { invitation, manage } = await publish(owner.page, title, { fields: { date: '2099-06-20' } });
  await owner.page.goto(manage);
  await owner.page.getByRole('tab', { name: 'Settings' }).click();
  const settings = owner.page.getByRole('navigation', { name: 'Settings sections' });
  await settings.getByRole('button', { name: 'Co-hosts' }).click();
  await expect(owner.page.getByRole('heading', { name: 'Co-hosts', exact: true })).toBeFocused();
  await owner.page.getByRole('button', { name: 'Create co-host link' }).click();
  const link = owner.page.getByLabel('Co-host invite link');
  await expect(link).toHaveValue(/#co-host=/);

  const coHost = await newBrowser(browser);
  await coHost.page.setViewportSize({ width: 390, height: 844 });
  await coHost.page.goto(await link.inputValue());
  await expect(coHost.page).toHaveURL(/sign-in/);
  await coHost.page.getByRole('link', { name: 'Create an account' }).click();
  const email = freshEmail();
  await coHost.page.locator('#accountEmail').fill(email);
  await coHost.page.locator('#accountPassword').fill(PASSWORD);
  await coHost.page.getByRole('button', { name: 'Create account' }).click();
  await expect(coHost.page.locator('#accountStatus')).toContainText(email);
  await coHost.page.goto(await emailLink(coHost.page, email));
  await expect(coHost.page.locator('#accountStatus')).toContainText('confirmed');
  await coHost.page.goto('/sign-in.html');
  await coHost.page.locator('#accountEmail').fill(email);
  await coHost.page.locator('#accountPassword').fill(PASSWORD);
  await coHost.page.locator('#accountForm button').click();
  await coHost.page.getByRole('button', { name: 'Accept co-host invite' }).click();
  await expect(coHost.page.getByRole('heading', { name: title, level: 1 })).toBeVisible();

  await coHost.page.goto('/my-invitations.html');
  await coHost.page.getByRole('link', { name: title }).click();
  await coHost.page.getByRole('tab', { name: 'Settings' }).click();
  await expect(coHost.page.getByRole('navigation', { name: 'Settings sections' })).toBeHidden();
  await expect(coHost.page.getByRole('button', { name: 'Create co-host link' })).toBeHidden();
  await expect(coHost.page.getByRole('button', { name: 'Delete the invitation' })).toBeHidden();
  coHost.page.once('dialog', (dialog) => dialog.accept());
  await coHost.page.getByRole('button', { name: 'Switch to guest-list mode' }).click();
  await coHost.page.locator('#deadlineDate').fill('2099-06-19');
  await coHost.page.getByRole('button', { name: 'Save deadline' }).click();
  await expect(coHost.page.locator('#deadlineSummary')).toContainText('June 19, 2099');
  coHost.page.once('dialog', (dialog) => dialog.accept());
  await coHost.page.getByRole('button', { name: 'End invitation' }).click();
  await expect(coHost.page.getByText('The invitation has ended.', { exact: true })).toBeVisible();
  expect((await coHost.page.request.get(invitation)).status()).toBe(410);

  await owner.page.reload();
  await expect(owner.page.getByText(email)).toBeVisible();
  await owner.page.getByRole('button', { name: 'Remove ' + email }).click();
  await expect(owner.page.getByText(email)).toBeHidden();
  await coHost.page.reload();
  await expect(coHost.page.locator('#manageContent')).toBeHidden();
  expect([...owner.problems, ...coHost.problems]).toEqual([]);
});
