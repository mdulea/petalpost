// Fails when the language sheet, the Help page, the guides' "Copy wording to editor" or the ended page break in
// Chromium. Checks: the language chip opens a modal in the middle of the page on a desktop and a bottom sheet on a
// phone, both springing open, and Apply opens the page in the other language while Cancel and Escape stay; every guide
// keeps its address in both languages and the Romanian-only guide has no English pair; a Help question opens and closes
// its answer over 300ms on grid-template-rows, the search shows only matching questions with their count, and the Help
// page has a Romanian pair; "Copy wording to editor" fills the editor's text fields and keeps the draft's template, and
// a signed-in host gets the wording in a draft of the account; the ended page offers Make your own and no host contact,
// and has no live chat. Under reduced motion neither the sheet nor the accordions animate. No page breaks the
// Content-Security-Policy.
// Run: pnpm test:browser tests/public-pages.spec.js
import { expect, test } from '@playwright/test';
import { ROUTE_PAIRS } from '../public/js/i18n.js';
import { newBrowser, signIn, signInOnPage, watch } from './browser-setup.js';

// Opens the language sheet and returns the animations running on it right after it opens.
async function openSheet(page) {
  await page.locator('.pill-lang').click();
  const sheet = page.locator('#langSheet');
  await expect(sheet).toBeVisible();
  return sheet.evaluate((el) => el.getAnimations().map((a) => a.effect.getTiming().easing));
}

test('on a desktop the language chip opens a modal that springs open, and Apply opens the other language', async ({
  page,
}) => {
  const problems = watch(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/invitation-wording.html');
  const easings = await openSheet(page);
  expect(easings).toHaveLength(1);
  expect(easings[0]).toMatch(/^linear\(/);
  const box = await page.locator('#langSheet').boundingBox();
  expect(Math.abs(box.x + box.width / 2 - 640)).toBeLessThan(2);
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked();

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#langSheet')).toBeHidden();
  await openSheet(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#langSheet')).toBeHidden();
  await expect(page).toHaveURL(/\/invitation-wording\.html$/);

  await openSheet(page);
  await page.locator('#langSheet').getByText('Română').click();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page).toHaveURL(/\/ro\/text-invitatii\.html$/);
  expect(problems).toEqual([]);
});

test('on a phone the language sheet is a bottom sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/ro/invitatii-digitale-sau-tiparite.html');
  await openSheet(page);
  const sheet = page.locator('#langSheet');
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const box = await sheet.boundingBox();
  expect(box.x).toBe(0);
  expect(box.width).toBe(390);
  expect(Math.round(box.y + box.height)).toBe(800);
  await expect(page.getByRole('radio', { name: 'Română' })).toBeChecked();
  await page.locator('#langSheet').getByText('English').click();
  await page.getByRole('button', { name: 'Aplică' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('every guide keeps its address in both languages and the Romanian-only guide has no English pair', () => {
  const guides = ROUTE_PAIRS.filter((pair) => pair.guide).map(({ key, en, ro }) => ({ key, en, ro }));
  expect(guides).toEqual([
    { key: 'wording', en: 'invitation-wording.html', ro: 'ro/text-invitatii.html' },
    { key: 'when-to-send', en: 'when-to-send-invitations.html', ro: 'ro/cand-sa-trimiti-invitatiile.html' },
    { key: 'digital-or-printed', en: null, ro: 'ro/invitatii-digitale-sau-tiparite.html' },
  ]);
  expect(ROUTE_PAIRS.find((pair) => pair.key === 'help')).toMatchObject({ en: 'help.html', ro: 'ro/ajutor.html' });
});

for (const path of ['/invitation-wording.html', '/when-to-send-invitations.html', '/ro/text-invitatii.html']) {
  test(`the guide at ${path} opens with its outline`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response.status()).toBe(200);
    await expect(page.locator('.guide-outline li').first()).toBeVisible();
  });
}

test('a Help answer opens and closes over 300ms, and the search shows only the matching questions', async ({
  page,
}) => {
  const problems = watch(page);
  await page.goto('/help.html');
  const question = page.getByRole('button', { name: 'Do guests need an account?' });
  const answer = page.locator('#faq-guests');
  await expect(answer).toBeHidden();
  const transition = await answer.evaluate((el) => getComputedStyle(el).transition);
  expect(transition).toContain('grid-template-rows 0.3s cubic-bezier(0.25, 1, 0.5, 1)');
  await question.click();
  await expect(question).toHaveAttribute('aria-expanded', 'true');
  await expect(answer).toBeVisible();
  await expect(answer).toContainText('no email address');
  await question.click();
  await expect(answer).toBeHidden();

  await page.fill('#helpSearch', 'CSV');
  await expect(page.locator('.faq-item:visible')).toHaveCount(1);
  await expect(page.locator('#helpCount')).toHaveText('1 answer');
  await expect(page.locator('#faq-start')).toBeHidden();
  await page.fill('#helpSearch', 'printing shipping');
  await expect(page.locator('.faq-item:visible')).toHaveCount(0);
  await expect(page.locator('#helpCount')).toContainText('No answer matches');
  await expect(page.getByRole('link', { name: 'contact@petalpost.ro' }).first()).toBeVisible();
  await expect(page.getByText(/live chat/i)).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('the Romanian Help page searches without diacritics', async ({ page }) => {
  await page.goto('/ro/ajutor.html');
  await page.fill('#helpSearch', 'termen Bucurestiului');
  await expect(page.locator('.faq-item:visible')).toHaveCount(1);
  await expect(page.locator('#helpCount')).toHaveText('un răspuns');
});

test('"Copy wording to editor" fills the text fields and keeps the template of the draft', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/editor.html?t=wedding');
  await page.fill('#title', 'Draft title');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('petalpost:draft'))).toContain('Draft title');
  await page.goto('/invitation-wording.html');
  await page.getByRole('button', { name: 'Copy wording to editor' }).click();
  await expect(page).toHaveURL(/\/editor\.html\?draft=[\w-]{22}$/);
  await expect(page.locator('#title')).toHaveValue('Mia turns seven');
  await expect(page.locator('#eyebrow')).toHaveValue('Please join us for');
  await expect(page.locator('#hosts')).toHaveValue('Hosted by Ana and the Lopez family');
  await expect(page.locator('#rsvp')).toHaveValue('RSVP to Ana by December 5');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('petalpost:draft')).t)).toBe('wedding');
  expect(problems).toEqual([]);
});

test('a signed-in host copies wording into a draft of the account', async ({ browser }) => {
  const email = await signIn((await newBrowser(browser)).page);
  const { page, problems } = await newBrowser(browser);
  await signInOnPage(page, email);
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/ro/text-invitatii.html');
  await page.getByRole('button', { name: 'Copiază textul în editor' }).click();
  await expect(page).toHaveURL(/\/ro\/editor\.html\?draft=[\w-]{22}$/);
  await expect(page.locator('#title')).toHaveValue('Elena & Toma');
  await expect(page.locator('#rsvp')).toHaveValue('Confirmări până pe 1 mai');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('petalpost:ro:draft'))).toBeNull();
  await page.reload();
  await expect(page.locator('#title')).toHaveValue('Elena & Toma');
  const drafts = await page.evaluate(async () => (await (await fetch('/api/account/drafts')).json()).drafts);
  expect(drafts).toHaveLength(1);
  expect(problems).toEqual([]);
});

test('the ended page offers Make your own and no way to contact the host', async ({ page }) => {
  const problems = watch(page);
  for (const [path, make] of [
    ['/invitation-ended.html', 'Make your own'],
    ['/ro/invitatie-incheiata.html', 'Creează invitația'],
  ]) {
    await page.goto(path);
    const main = page.locator('main');
    await expect(main.getByRole('link', { name: make })).toHaveAttribute('href', /\/editor\.html$/);
    await expect(main.getByText(/contact/i)).toHaveCount(0);
    await expect(main.locator('a[href^="mailto:"]')).toHaveCount(0);
  }
  expect(problems).toEqual([]);
});

test.describe('under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('neither the language sheet nor a Help answer animates', async ({ page }) => {
    await page.goto('/help.html');
    expect(await openSheet(page)).toEqual([]);
    await page.keyboard.press('Escape');
    const answer = page.locator('#faq-cost');
    expect(await answer.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s');
    await page.getByRole('button', { name: 'Does Petalpost cost anything?' }).click();
    await expect(answer).toBeVisible();
  });
});
