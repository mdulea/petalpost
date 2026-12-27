// Fails when publishing stops needing a confirmed account, the host loses the draft on the way through the account
// pages, or My invitations stops opening the tracker in another browser. Checks: a signed-out host who publishes goes
// to the sign-in page, comes back to the editor with the same draft after signing in, which leaves no copy of it in
// the browser, and publishes it; an
// unconfirmed host who publishes goes to the confirmation page, comes back to the same draft after opening the email
// link, and publishes it; the account menu links My invitations, which lists the host's invitations under Upcoming and
// Past with their counts in English and Romanian; a card opens the tracker in a browser that never had the management
// link; a management link from before accounts, #<id>.<secret>, drops its secret from the address and opens the tracker
// at #<id> for the owner, while the secret gives another account no access; no page breaks the Content-Security-Policy
// or throws; a published invitation duplicates into a draft of its own, which deletes without it.
// Run: pnpm test:browser tests/my-invitations.spec.js
import { UI } from '../public/js/i18n.js';
import {
  editorTab,
  emailLink,
  expect,
  newBrowser,
  newHost,
  publish,
  signIn,
  signInOnPage,
  test,
} from './browser-setup.js';

const TITLE = 'Zoe turns 30';

// Starts a draft with TITLE in the editor and asks for its link.
async function draftAndPublish(page) {
  await page.goto('editor.html?t=birthday');
  await page.fill('#title', TITLE);
  await editorTab(page, 'share');
  await page.click('#publish');
}

// Publishing from the editor that the account pages returned to.
async function publishesDraft(page) {
  await expect(page).toHaveURL(/\/editor\.html\?draft=[A-Za-z0-9_-]{22}$/);
  await expect(page.locator('#title')).toHaveValue(TITLE);
  // The host pressed Share before the account pages, so the sheet opens again by itself.
  await expect(page.locator('dialog.shareSheet[open]')).toBeVisible();
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
}

test('a signed-out host signs in from Publish and publishes the same draft', async ({ browser }) => {
  const account = await newBrowser(browser);
  const email = await signIn(account.page);
  const { page, problems } = await newBrowser(browser);
  await draftAndPublish(page);
  // A browser that never signed in most likely belongs to a new host.
  await expect(page).toHaveURL(/\/sign-up\.html$/);
  await page.locator('main a[href*="sign-in"]').click();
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
  // Explicit dates keep the tabs right after the template's sample date passes.
  await publish(host.page, TITLE, { fields: { date: '2099-12-12' } });
  // The editor keeps publishing to its invitation, so the past one comes from a browser of its own.
  const past = await newBrowser(browser);
  await signInOnPage(past.page, email);
  await expect(past.page).toHaveURL(/\/$/);
  await publish(past.page, 'Last summer', { fields: { date: '2020-06-01' } });

  const other = await newBrowser(browser);
  await signInOnPage(other.page, email);
  await expect(other.page).toHaveURL(/\/$/);
  const header = other.page.locator('header.site');
  await header.locator('.account summary').click();
  await header.getByRole('link', { name: 'My invitations' }).first().click();
  await expect(other.page).toHaveURL(/\/my-invitations\.html$/);

  const cards = other.page.locator('#myInvitationsList .project');
  await expect(other.page.getByRole('button', { name: 'Upcoming (1)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(1);
  await expect(cards.locator('h2')).toHaveText(TITLE);
  await other.page.getByRole('button', { name: 'Past (1)' }).click();
  await expect(cards.locator('h2')).toHaveText('Last summer');
  await other.page.getByRole('button', { name: 'Upcoming (1)' }).click();

  await other.page.getByRole('link', { name: TITLE }).click();
  await expect(other.page).toHaveURL(/\/manage\.html#[A-Za-z0-9_-]{22}$/);
  await expect(other.page.locator('#manageHeading')).toHaveText(TITLE);
  await expect(other.page.locator('#manageContent')).toBeVisible();

  await other.page.goto('ro/invitatiile-mele.html');
  await expect(other.page.getByRole('button', { name: 'Urmează (1)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(cards.locator('h2')).toHaveText(TITLE);
  expect([...host.problems, ...past.problems, ...other.problems]).toEqual([]);
});

test('a management link from before accounts opens the tracker only for its owner, without the secret', async ({
  browser,
}) => {
  const host = await newHost(browser);
  const { invitation } = await publish(host.page, TITLE);
  const id = new URL(invitation).pathname.split('/').pop();
  const { secret } = JSON.parse(await host.page.evaluate(() => localStorage.getItem('petalpost:event')));
  const manage = `manage.html#${id}.${secret}`;

  await host.page.goto(manage);
  await expect(host.page).toHaveURL(new RegExp(`/manage\\.html#${id}$`));
  await expect(host.page.locator('#manageHeading')).toHaveText(TITLE);
  await expect(host.page.locator('#manageContent')).toBeVisible();

  const other = await newHost(browser);
  await other.page.goto(manage);
  await expect(other.page).toHaveURL(new RegExp(`/manage\\.html#${id}$`));
  await expect(other.page.locator('#manageStatus')).toHaveText('This link does not give access to this invitation.');
  await expect(other.page.locator('#manageContent')).toBeHidden();
  expect([...host.problems, ...other.problems]).toEqual([]);
});

test('a host duplicates a published invitation into a draft and deletes the copy', async ({ browser }) => {
  const account = await newBrowser(browser);
  const email = await signIn(account.page);
  const { page, problems } = await newBrowser(browser);
  await signInOnPage(page, email);
  await expect(page).toHaveURL(/\/$/);
  await publish(page, TITLE, { fields: { date: '2099-06-20' } });
  await page.goto('my-invitations.html');
  const cards = page.locator('#myInvitationsList .project');
  await cards.locator('[data-act="duplicate"]').click();
  await expect(page.locator('#notice')).toHaveText(UI.en.myInvitations.duplicated);
  await expect(page.locator('[data-tab="drafts"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards.locator('h2')).toHaveText([TITLE]);
  await page.reload();
  await page.click('[data-tab="drafts"]');
  await cards.locator('h2 a').click();
  await expect(page.locator('#title')).toHaveValue(TITLE);
  // The copy is a new invitation, which its first publish gives a link of its own.
  await editorTab(page, 'share');
  await expect(page.locator('#eventLink')).toHaveCount(0);
  await page.goto('my-invitations.html');
  await page.click('[data-tab="drafts"]');
  await cards.locator('[data-act="delete"]').click();
  await page.click('#confirmDelete');
  await expect(cards).toHaveCount(0);
  await page.click('[data-tab="upcoming"]');
  await expect(cards.locator('h2')).toHaveText([TITLE]);
  expect(problems).toEqual([]);
});
