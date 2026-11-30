// Fails when a signed-in host's draft stops following the account. Checks: every change in the editor reaches the
// account without a save button; the Drafts tab of My invitations in another browser lists the draft and opens it with
// the latest change, and a reload in the first browser shows a change made in the second; the Drafts tab deletes a
// draft; a change to a published invitation is a draft of changes, listed as unpublished changes, that leaves the
// invitation unchanged until the host publishes it, and publishing removes the draft; no page breaks the
// Content-Security-Policy or throws.
// Run: pnpm test:browser tests/drafts.spec.js
import { expect, test } from '@playwright/test';
import { editorStep, newBrowser, signIn, signInOnPage } from './browser-setup.js';

const DRAFT_URL = /\/editor\.html\?draft=([A-Za-z0-9_-]{22})$/;

// A browser signed in on the sign-in page to the account of email.
async function signedInBrowser(browser, email) {
  const host = await newBrowser(browser);
  await signInOnPage(host.page, email);
  await expect(host.page).toHaveURL(/\/$/);
  return host;
}

// The account's drafts as the page's session reads them.
const accountDrafts = (page) => page.evaluate(async () => (await (await fetch('/api/account/drafts')).json()).drafts);

// The title of the published invitation id, as a guest's browser reads it.
const publishedTitle = async (browser, id) => {
  const guest = await newBrowser(browser);
  return (await (await guest.page.request.get(`/api/events/${id}`)).json()).d.title;
};

test('a draft follows the account to another browser, and My invitations deletes it', async ({ browser }) => {
  const email = await signIn((await newBrowser(browser)).page);
  const first = await signedInBrowser(browser, email);
  await first.page.goto('editor.html?t=birthday');
  await first.page.fill('#title', 'Zoe turns 30');
  await expect(first.page).toHaveURL(DRAFT_URL);
  await expect.poll(async () => (await accountDrafts(first.page)).map((d) => d.d.title)).toEqual(['Zoe turns 30']);

  const second = await signedInBrowser(browser, email);
  await second.page.goto('my-invitations.html');
  await second.page.getByRole('button', { name: 'Drafts (1)' }).click();
  const card = second.page.locator('#myInvitationsList .feed-card');
  await expect(card.locator('.feed-occasion')).toContainText('Draft');
  await card.getByRole('link', { name: 'Zoe turns 30' }).click();
  await expect(second.page).toHaveURL(DRAFT_URL);
  await expect(second.page.locator('#title')).toHaveValue('Zoe turns 30');
  await second.page.fill('#title', 'Zoe turns 31');
  await expect.poll(async () => (await accountDrafts(second.page)).map((d) => d.d.title)).toEqual(['Zoe turns 31']);

  await first.page.reload();
  await expect(first.page.locator('#title')).toHaveValue('Zoe turns 31');

  await second.page.goto('my-invitations.html');
  await second.page.getByRole('button', { name: 'Drafts (1)' }).click();
  second.page.once('dialog', (dialog) => dialog.accept());
  await card.getByRole('button', { name: 'Delete the draft Zoe turns 31' }).click();
  await expect(second.page.getByRole('button', { name: 'Drafts (0)' })).toBeVisible();
  await expect(second.page.locator('#myInvitationsStatus')).toHaveText('The draft is deleted.');
  expect(await accountDrafts(second.page)).toEqual([]);
  expect([...first.problems, ...second.problems]).toEqual([]);
});

test('a change to a published invitation waits in a draft until the host publishes it', async ({ browser }) => {
  const email = await signIn((await newBrowser(browser)).page);
  const { page, problems } = await signedInBrowser(browser, email);
  await page.goto('editor.html?t=birthday');
  await page.fill('#title', 'Zoe turns 30');
  await editorStep(page, 'review');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
  const id = (await page.locator('#eventLink').inputValue()).split('/').pop();
  await expect(page).toHaveURL(new RegExp(`/editor\\.html\\?event=${id}$`));
  expect(await accountDrafts(page)).toEqual([]);

  await editorStep(page, 'design');
  await page.fill('#title', 'Zoe turns 31');
  await expect
    .poll(async () => (await accountDrafts(page)).map((d) => [d.eventId, d.d.title]))
    .toEqual([[id, 'Zoe turns 31']]);
  expect(await publishedTitle(browser, id)).toBe('Zoe turns 30');

  // A reload opens the draft of changes, and My invitations lists it as unpublished changes.
  await page.reload();
  await expect(page.locator('#title')).toHaveValue('Zoe turns 31');
  await page.goto('my-invitations.html');
  await page.getByRole('button', { name: 'Drafts (1)' }).click();
  await expect(page.locator('#myInvitationsList .feed-occasion')).toContainText('Unpublished changes');
  await page.getByRole('link', { name: 'Zoe turns 31' }).click();
  // The editor fills the form once the draft has loaded.
  await expect(page.locator('#title')).toHaveValue('Zoe turns 31');

  await editorStep(page, 'review');
  await page.click('#publish');
  await expect.poll(() => publishedTitle(browser, id)).toBe('Zoe turns 31');
  expect(await accountDrafts(page)).toEqual([]);
  expect(problems).toEqual([]);
});
