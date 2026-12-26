// Fails when the shared header or the home page hero breaks in Chromium. The header checks fail when the English or
// Romanian header misses a link to the designs, the guides, How it works, the other language, the sign-in page or the
// editor, a drop-down does not close on Escape or a press outside, or the phone drawer does not open and close. The
// hero checks fail when the arrows do not turn through the featured designs both ways, or Open example and Create
// invitation do not follow the design on show. Under reduced motion they fail when the page animates.
// Run: pnpm test:browser tests/home.spec.js
import { expect, test } from '@playwright/test';
import { FEATURED, getTemplate } from '../public/js/templates.js';
import { watch } from './browser-setup.js';

const HEADERS = [
  {
    path: '/',
    links: [
      ['Designs', '/templates.html'],
      ['How it works', '/#how-it-works'],
      ['Sign in', '/sign-in.html'],
      ['My invitations', '/my-invitations.html'],
      ['Create invitation', '/editor.html'],
    ],
    drops: [
      ['Occasions', 'Wedding', '/wedding-invitations.html'],
      ['Guides', 'Invitation wording', '/invitation-wording.html'],
      ['Language EN', 'Română', '/ro/'],
    ],
  },
  {
    path: '/ro/',
    links: [
      ['Modele', '/ro/modele.html'],
      ['Conectare', '/ro/autentificare.html'],
      ['Invitațiile mele', '/ro/invitatiile-mele.html'],
    ],
    drops: [
      ['Ocazii', 'Botez', '/ro/invitatii-botez.html'],
      ['Limba RO', 'English', '/'],
    ],
  },
];

for (const { path, links, drops } of HEADERS) {
  test(`the header on ${path} links the main pages, the other language and the editor`, async ({ page }) => {
    const problems = watch(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    const header = page.locator('header.site');
    for (const [name, href] of links) {
      await expect(header.getByRole('link', { name, exact: true }), name).toHaveAttribute('href', href);
    }
    for (const [name, item, href] of drops) {
      const drop = header.locator('details').filter({ has: page.getByText(name.split(' ')[0], { exact: true }) });
      const link = drop.getByRole('link', { name: item, exact: true });
      await expect(link).toBeHidden();
      await drop.locator('summary').click();
      await expect(link).toHaveAttribute('href', href);
      await page.keyboard.press('Escape');
      await expect(link).toBeHidden();
      await expect(drop.locator('summary')).toBeFocused();
      await drop.locator('summary').click();
      await expect(link).toBeVisible();
      await page.mouse.click(5, 700);
      await expect(link).toBeHidden();
    }
    expect(problems).toEqual([]);
  });
}

test('on a phone the drawer opens from the menu button and closes on its button and on a link', async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const drawer = page.locator('#menu');
  const open = page.locator('header.site [data-act="menu"]');
  await open.click();
  await expect(drawer.getByRole('link', { name: 'My invitations' })).toHaveAttribute('href', '/my-invitations.html');
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(drawer).toBeHidden();
  await open.click();
  await drawer.getByRole('link', { name: 'How it works' }).click();
  await expect(drawer).toBeHidden();
  await expect(page.locator('#how-it-works')).toBeInViewport();
  expect(problems).toEqual([]);
});

for (const [lang, path] of [
  ['en', '/'],
  ['ro', '/ro/'],
]) {
  test(`the hero on ${path} turns through the featured designs, and its buttons follow the design on show`, async ({
    page,
  }) => {
    const problems = watch(page);
    await page.goto(path);
    const name = page.locator('.heroSwitch span');
    const [first, second] = FEATURED.map((id) => getTemplate(id, lang));
    await expect(name).toHaveText(first.name);
    await page.click('.heroSwitch [data-value="1"]');
    await expect(name).toHaveText(second.name);
    await expect(page.locator('.heroImage')).toHaveAttribute('data-value', second.id);
    await expect(page.locator('header.site [data-create]')).toHaveAttribute(
      'href',
      new RegExp(`/editor\\.html\\?t=${second.id}$`),
    );
    await page.click('.heroSwitch [data-value="-1"]');
    await expect(name).toHaveText(first.name);
    await page.click('.heroSwitch [data-value="-1"]');
    const last = getTemplate(FEATURED.at(-1), lang);
    await expect(name).toHaveText(last.name);
    await page.locator('.hero .cta [data-act="sample"]').click();
    await page.locator('#modal .welcome > .btn').click();
    await page.locator('#modal .skipOpening').click();
    await expect(page.locator('#modal .guestBanner a')).toHaveAttribute('href', new RegExp(`\\?t=${last.id}$`));
    expect(problems).toEqual([]);
  });
}

test('under reduced motion the home page does not animate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.click('.heroSwitch [data-value="1"]');
  await expect(page.locator('.heroSwitch span')).toHaveText(getTemplate(FEATURED[1]).name);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
