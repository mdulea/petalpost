// Fails when publishing stops needing a confirmed account, the host loses the draft on the way through the account
// pages, or My invitations stops opening the tracker in another browser. Checks: a signed-out host who publishes goes
// to the sign-in page, comes back to the editor with the same draft after signing in, which leaves no copy of it in
// the browser, and publishes it; an
// unconfirmed host who publishes goes to the confirmation page, comes back to the same draft after opening the email
// link, and publishes it; the account menu links My invitations, which lists the host's invitations under Upcoming and
// Past with their counts in English and Romanian; a card opens the tracker in a browser that never had the management
// link; the management link of an invitation from before accounts adds it to a signed-in host's account, and a
// signed-out host goes to the sign-in page first, and either way the page moves to the tracker at #<id> and My
// invitations lists it; after that claim, the same link shows another account that it no longer works; no page breaks
// the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/my-invitations.spec.js
import { expect, test } from '@playwright/test';
import { LEGACY_PATH } from '../scripts/server.js';
import { editorStep, emailLink, newBrowser, newHost, publish, signIn, signInOnPage } from './browser-setup.js';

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
  await expect(page).toHaveURL(/\/editor\.html\?draft=[A-Za-z0-9_-]{22}$/);
  await expect(page.locator('#title')).toHaveValue(TITLE);
  await editorStep(page, 'review');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
}

test('a signed-out host signs in from Publish and publishes the same draft', async ({ browser }) => {
  const account = await newBrowser(browser);
  const email = await signIn(account.page);
  const { page, problems } = await newBrowser(browser);
  await draftAndPublish(page);
  await expect(page).toHaveURL(/\/sign-in\.html$/);
  await signInOnPage(page, email);
  await publishesDraft(page);
  // The account holds the draft now, so this browser keeps no copy.
  expect(await page.evaluate(() => localStorage.getItem('petalpost:draft'))).toBeNull();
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
  await publish(past.page, 'Last summer', { fields: { date: '2020-06-01' } });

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

// Publishes TITLE from a host of its own and makes it an invitation from before accounts, with no owner. Its management
// link carries the secret that the editor stored. Returns the invitation id and the management link.
async function legacyInvitation(browser) {
  const { page } = await newHost(browser);
  const { invitation } = await publish(page, TITLE);
  const id = new URL(invitation).pathname.split('/').pop();
  const { secret } = JSON.parse(await page.evaluate(() => localStorage.getItem('petalpost:event')));
  const { origin } = new URL(test.info().project.use.baseURL);
  expect((await page.request.post(LEGACY_PATH, { data: { id }, headers: { origin } })).status()).toBe(204);
  return { id, manage: `manage.html#${id}.${secret}` };
}

// The page shows the tracker of the claimed invitation at #<id>, and My invitations lists it.
async function claimed(page, id) {
  await expect(page).toHaveURL(new RegExp(`/manage\\.html#${id}$`));
  await expect(page.locator('#manageHeading')).toHaveText(TITLE);
  await expect(page.locator('#manageContent')).toBeVisible();
  await page.goto('my-invitations.html');
  await expect(page.locator('#myInvitationsList .feed-name')).toHaveText([TITLE]);
}

test('a signed-in host who opens a management link from before accounts adds the invitation to the account', async ({
  browser,
}) => {
  const { id, manage } = await legacyInvitation(browser);
  const { page, problems } = await newHost(browser);
  await page.goto(manage);
  await claimed(page, id);

  const other = await newHost(browser);
  await other.page.goto(manage);
  await expect(other.page.locator('#manageHeading')).toHaveText('This management link does not work');
  await expect(other.page.locator('#manageStatus')).toHaveText(
    'This management link no longer works, because the invitation belongs to an account. Sign in with that account to open it.',
  );
  await expect(other.page.locator('#manageContent')).toBeHidden();
  expect([...problems, ...other.problems]).toEqual([]);
});

test('a signed-out host who opens a management link from before accounts signs in, then the claim happens', async ({
  browser,
}) => {
  const { id, manage } = await legacyInvitation(browser);
  const account = await newBrowser(browser);
  const email = await signIn(account.page);
  const { page, problems } = await newBrowser(browser);
  await page.goto(manage);
  await expect(page).toHaveURL(/\/sign-in\.html$/);
  await signInOnPage(page, email);
  await claimed(page, id);
  expect([...account.problems, ...problems]).toEqual([]);
});
