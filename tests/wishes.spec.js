// A guest leaves a wish without replying. The tracker controls when other guests can see it.
import { expect, test } from '@playwright/test';
import { newBrowser, newHost, publish } from './browser-setup.js';

test('a guest leaves a wish and the host shares and hides it', async ({ browser }) => {
  const host = await newHost(browser);
  const { invitation, manage } = await publish(host.page, 'Zoe turns 30');
  const guest = await newBrowser(browser);
  await guest.page.goto(invitation);
  await guest.page.getByRole('region', { name: 'Leave a wish' }).getByLabel('Your name').fill('Ana');
  await guest.page.getByLabel('Your wish').fill('Have a lovely day!');
  await guest.page.getByRole('button', { name: 'Send wish' }).click();
  await expect(guest.page.getByText('Your wish was sent.')).toBeVisible();
  await expect(guest.page.getByText('Have a lovely day!')).toHaveCount(0);

  await host.page.goto(manage);
  await host.page.getByRole('tab', { name: 'Wishes' }).click();
  await expect(host.page.getByText('Have a lovely day!')).toBeVisible();
  await host.page.getByLabel('Show the tree to guests').check();
  await expect(host.page.getByText('The tree is visible to guests.')).toBeVisible();
  await guest.page.reload();
  await expect(guest.page.getByText('Have a lovely day!')).toBeVisible();

  await host.page.getByRole('button', { name: 'Hide wish from Ana' }).click();
  await expect(host.page.getByRole('button', { name: 'Show wish from Ana' })).toBeVisible();
  await guest.page.reload();
  await expect(guest.page.getByText('No wishes yet.')).toBeVisible();
  expect([...host.problems, ...guest.problems]).toEqual([]);
});
