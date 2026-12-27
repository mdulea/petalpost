import { editorTab, expect, newBrowser, signIn, signInOnPage, test } from './browser-setup.js';

const DRAFT_URL = /\/editor\.html\?draft=([A-Za-z0-9_-]{22})$/;

async function signedInBrowser(browser, email) {
  const host = await newBrowser(browser);
  await signInOnPage(host.page, email);
  await expect(host.page).toHaveURL(/\/$/);
  return host;
}

const accountDrafts = (page) => page.evaluate(async () => (await (await fetch('/api/account/drafts')).json()).drafts);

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
  const card = second.page.locator('#myInvitationsList .project');
  await expect(card.locator('.kind')).toContainText('Draft');
  await card.getByRole('link', { name: 'Zoe turns 30' }).click();
  await expect(second.page).toHaveURL(DRAFT_URL);
  await expect(second.page.locator('#title')).toHaveValue('Zoe turns 30');
  await second.page.fill('#title', 'Zoe turns 31');
  await expect.poll(async () => (await accountDrafts(second.page)).map((d) => d.d.title)).toEqual(['Zoe turns 31']);

  await first.page.reload();
  await expect(first.page.locator('#title')).toHaveValue('Zoe turns 31');

  await second.page.goto('my-invitations.html');
  await second.page.getByRole('button', { name: 'Drafts (1)' }).click();
  await card.getByRole('button', { name: 'Delete the draft Zoe turns 31' }).click();
  await second.page.click('#confirmDelete');
  await expect(second.page.getByRole('button', { name: 'Drafts (0)' })).toBeVisible();
  await expect(second.page.locator('#notice')).toHaveText('The draft is deleted.');
  expect(await accountDrafts(second.page)).toEqual([]);
  expect([...first.problems, ...second.problems]).toEqual([]);
});

test('a change to a published invitation waits in a draft until the host publishes it', async ({ browser }) => {
  const email = await signIn((await newBrowser(browser)).page);
  const { page, problems } = await signedInBrowser(browser, email);
  await page.goto('editor.html?t=birthday');
  await page.fill('#title', 'Zoe turns 30');
  await editorTab(page, 'share');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
  const id = (await page.locator('#eventLink').getAttribute('href')).split('/').pop();
  await expect(page).toHaveURL(new RegExp(`/editor\\.html\\?event=${id}$`));
  expect(await accountDrafts(page)).toEqual([]);

  await editorTab(page, 'text');
  await page.fill('#title', 'Zoe turns 31');
  await expect
    .poll(async () => (await accountDrafts(page)).map((d) => [d.eventId, d.d.title]))
    .toEqual([[id, 'Zoe turns 31']]);
  expect(await publishedTitle(browser, id)).toBe('Zoe turns 30');

  await page.reload();
  await expect(page.locator('#title')).toHaveValue('Zoe turns 31');
  await page.goto('my-invitations.html');
  await page.getByRole('button', { name: 'Drafts (1)' }).click();
  await expect(page.locator('#myInvitationsList .kind')).toContainText('Unpublished changes');
  await page.getByRole('link', { name: 'Zoe turns 31' }).click();

  await expect(page.locator('#title')).toHaveValue('Zoe turns 31');

  await editorTab(page, 'share');
  await page.click('#publish');
  await expect.poll(() => publishedTitle(browser, id)).toBe('Zoe turns 31');
  expect(await accountDrafts(page)).toEqual([]);
  expect(problems).toEqual([]);
});
