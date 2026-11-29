// Fails when publishing stops needing a confirmed account, the host loses the draft on the way through the account
// pages, or My invitations stops opening the tracker in another browser. Checks: a signed-out host who publishes goes
// to the sign-in page, comes back to the editor with the same draft after signing in, and publishes it; an
// unconfirmed host who publishes goes to the confirmation page, comes back to the same draft after opening the email
// link, and publishes it; the account menu links My invitations, which lists the host's invitations under Upcoming and
// Past with their counts in English and Romanian; a card opens the tracker in a browser that never had the management
// link; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/my-invitations.spec.js
import { expect, test } from '@playwright/test';
import { editorStep, emailLink, newBrowser, PASSWORD, publish, signIn } from './browser-setup.js';

const TITLE = 'Zoe turns 30';

// Starts a draft with TITLE in the editor and presses Publish.
async function draftAndPublish(page) {
  await page.goto('editor.html?t=birthday');
  await page.fill('#title', TITLE);
  await editorStep(page, 'review');
  await page.click('#publish');
}

// Publishing from the editor that the account pages returned to.
async function publishesDraft(page) {
  await expect(page).toHaveURL(/\/editor\.html$/);
  await expect(page.locator('#title')).toHaveValue(TITLE);
  await editorStep(page, 'review');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
}

async function signInOnPage(page, email) {
  await page.goto('sign-in.html');
  await page.fill('#accountEmail', email);
  await page.fill('#accountPassword', PASSWORD);
  await page.locator('#accountForm button[type="submit"]').click();
}

test('a signed-out host signs in from Publish and publishes the same draft', async ({ browser }) => {
  const account = await newBrowser(browser);
  const email = await signIn(account.page);
  const { page, problems } = await newBrowser(browser);
  await draftAndPublish(page);
  await expect(page).toHaveURL(/\/sign-in\.html$/);
  await signInOnPage(page, email);
  await publishesDraft(page);
  expect([...account.problems, ...problems]).toEqual([]);
});

test('an unconfirmed host confirms the email address from Publish and publishes the same draft', async ({
  browser,
}) => {
  const { page, problems } = await newBrowser(browser);
  const email = await signIn(page, { verify: false });
  await draftAndPublish(page);
  await expect(page).toHaveURL(/\/verify-email\.html$/);
  // The host opens the email link in a new tab of the same browser.
  const tab = await page.context().newPage();
  await tab.goto(await emailLink(page, email));
  await publishesDraft(tab);
  expect(problems).toEqual([]);
});

test('the owner opens the tracker from My invitations in another browser', async ({ browser }) => {
  const host = await newBrowser(browser);
  const email = await signIn(host.page);
  await publish(host.page, TITLE);
  // The editor keeps publishing to its invitation, so the past one comes from a browser of its own.
  const past = await newBrowser(browser);
  await signInOnPage(past.page, email);
  await expect(past.page).toHaveURL(/\/$/);
  await publish(past.page, 'Last summer', { date: '2020-06-01' });

  const other = await newBrowser(browser);
  await signInOnPage(other.page, email);
  await expect(other.page).toHaveURL(/\/$/);
  const header = other.page.locator('.site-header');
  await header.locator('.account-menu summary').click();
  await header.getByRole('link', { name: 'My invitations' }).click();
  await expect(other.page).toHaveURL(/\/my-invitations\.html$/);

  const cards = other.page.locator('#myInvitationsList .feed-card');
  await expect(other.page.getByRole('button', { name: 'Upcoming (1)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(1);
  await expect(cards.locator('.feed-name')).toHaveText(TITLE);
  await other.page.getByRole('button', { name: 'Past (1)' }).click();
  await expect(cards.locator('.feed-name')).toHaveText('Last summer');
  await other.page.getByRole('button', { name: 'Upcoming (1)' }).click();

  await other.page.getByRole('link', { name: TITLE }).click();
  await expect(other.page).toHaveURL(/\/manage\.html#[A-Za-z0-9_-]{22}$/);
  await expect(other.page.locator('#manageHeading')).toHaveText(TITLE);
  await expect(other.page.locator('#manageContent')).toBeVisible();

  await other.page.goto('ro/invitatiile-mele.html');
  await expect(other.page.getByRole('button', { name: 'Urmează (1)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(cards.locator('.feed-name')).toHaveText(TITLE);
  expect([...host.problems, ...past.problems, ...other.problems]).toEqual([]);
});
