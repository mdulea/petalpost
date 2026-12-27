import { expect, newBrowser, newHost, publish, skipOpening, test } from './browser-setup.js';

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
  await host.page.getByRole('tab', { name: 'Invitation' }).click();
  await expect(host.page.getByText('Have a lovely day!')).toBeVisible();

  await host.page.route('**/wishes/manage', async (route) => {
    if (route.request().method() !== 'PATCH') return route.continue();
    expect((await route.fetch()).status()).toBe(204);
    await route.abort();
  });
  await host.page.getByLabel('Show the tree to guests').check();
  await expect(host.page.getByText('The tree is visible to guests.')).toBeVisible();
  await guest.page.reload();
  await expect(guest.page.getByText('Have a lovely day!')).toBeVisible();
  await expect(guest.page.getByRole('heading', { name: 'Leave a wish', level: 2 })).toBeVisible();
  await expect(guest.page.getByRole('heading', { name: 'Wishes tree', level: 3 })).toBeVisible();

  await host.page.getByRole('button', { name: 'Hide wish from Ana' }).click();
  await expect(host.page.getByRole('button', { name: 'Show wish from Ana' })).toBeVisible();
  await guest.page.reload();
  await expect(guest.page.getByText('No wishes yet.')).toBeVisible();
  expect([...host.problems, ...guest.problems]).toEqual([]);
});

test('two guest tabs share the same wish limit without Web Locks', async ({ browser }) => {
  const host = await newHost(browser);
  const { invitation } = await publish(host.page, 'Zoe turns 30');
  const guest = await newBrowser(browser);
  const context = guest.page.context();
  await context.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  const second = await context.newPage();
  await skipOpening(second);
  await Promise.all([guest.page.goto(invitation), second.goto(invitation)]);
  const send = async (page, message) => {
    const form = page.getByRole('region', { name: 'Leave a wish' });
    await form.getByLabel('Your name').fill('Ana');
    await form.getByLabel('Your wish').fill(message);
    await form.getByRole('button', { name: 'Send wish' }).click();
  };
  await Promise.all([send(guest.page, 'First'), send(second, 'Second')]);
  for (const page of [guest.page, second]) await expect(page.getByText('Your wish was sent.')).toBeVisible();
  await send(guest.page, 'Third');
  await expect(guest.page.getByText('Your wish was sent.')).toBeVisible();
  await send(second, 'Fourth');
  await expect(second.getByText('You have already sent 3 wishes from this browser for this invitation.')).toBeVisible();
});
