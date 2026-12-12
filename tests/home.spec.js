// Fails when the shared header or the home page hero breaks in Chromium. The header checks fail when the English or
// Romanian header misses a link to Occasions, Guides, How it works, the other language, the sign-in page or the editor,
// or the header does not shrink from 96px to 60px past 60px of scroll, moves the page below it, or misses its 250ms
// ease-out. The hero checks fail when the home page shows more than the hero of desktop screen 01, Browse designs does
// not open the occasions directory, the fan misses its three botanical cards, its envelope or its reply card, the cards
// do not rise in on cubic-bezier(0.16, 1, 0.3, 1), or the cursor parallax runs on a touch screen or does not run with a
// mouse. Under reduced motion they fail when the header, the fan or the parallax animate.
// Run: pnpm test:browser tests/home.spec.js
import { devices, expect, test } from '@playwright/test';
import { HERO_FAN } from '../public/js/templates.js';
import { watch } from './browser-setup.js';

const HEADERS = [
  {
    path: '/',
    links: [
      ['Occasions', '/occasions.html'],
      ['Guides', '/invitation-wording.html'],
      ['How it works', '/about.html#how-it-works'],
      ['Română', '/ro/'],
      ['Sign in', '/sign-in.html'],
      ['Make your own', '/editor.html'],
    ],
  },
  {
    path: '/ro/',
    links: [
      ['Ocazii', '/ro/ocazii.html'],
      ['Ghiduri', '/ro/text-invitatii.html'],
      ['Cum funcționează', '/ro/despre.html#cum-functioneaza'],
      ['English', '/'],
      ['Conectare', '/ro/autentificare.html'],
      ['Creează invitația', '/ro/editor.html'],
    ],
  },
];

for (const { path, links } of HEADERS) {
  test(`the header on ${path} links the main pages, the other language and the editor`, async ({ page }) => {
    const problems = watch(page);
    await page.goto(path);
    const header = page.locator('.site-header');
    for (const [name, href] of links) {
      await expect(header.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
    }
    await expect(page.locator('#main > section')).toHaveCount(1);
    await expect(page.locator('#heroCards .hero-fan-card')).toHaveCount(3);
    expect(problems).toEqual([]);
  });
}

// Scrolls to top and waits until no animation runs, then returns the header's bottom edge in the viewport and the
// document position of the main content.
const scrollAndMeasure = (page, top) =>
  page.evaluate(async (top) => {
    scrollTo({ top, behavior: 'instant' });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const running = () => document.getAnimations().filter((a) => a.playState === 'running');
    while (running().length) await Promise.allSettled(running().map((a) => a.finished));
    return {
      headerBottom: document.querySelector('.site-header').getBoundingClientRect().bottom,
      mainTop: document.getElementById('main').getBoundingClientRect().top + scrollY,
    };
  }, top);

test('the header shrinks from 96px to 60px past 60px of scroll in 250ms without moving the page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const path of ['/', '/privacy.html', '/editor.html']) {
    await page.goto(path);
    const before = await scrollAndMeasure(page, 0);
    expect(before.headerBottom).toBe(96);
    expect(await scrollAndMeasure(page, 60)).toEqual(before);
    const after = await scrollAndMeasure(page, 200);
    expect(after.headerBottom).toBe(60);
    expect(after.mainTop).toBe(before.mainTop);
    const style = await page.locator('.site-header').evaluate((el) => {
      const { transitionDuration, transitionTimingFunction } = getComputedStyle(el);
      return [transitionDuration, transitionTimingFunction];
    });
    expect(style).toEqual(['0.25s, 0.25s', 'ease-out, ease-out']);
    expect((await scrollAndMeasure(page, 0)).headerBottom).toBe(96);
  }
});

test('the hero fans out three botanical cards in front of the envelope and links to the occasions', async ({
  page,
}) => {
  const problems = watch(page);
  await page.setViewportSize({ width: 1376, height: 768 });
  await page.goto('/');
  const fan = page.locator('#heroCards .hero-fan-card');
  await expect(fan.locator('.invite')).toHaveCount(HERO_FAN.en.length);
  await expect(page.locator('#heroEnvelope svg')).toBeVisible();
  await expect(page.locator('.hero-rsvp')).toBeVisible();
  // The cards rise in one after another on the entrance easing of the motion sheets.
  const easings = await fan.evaluateAll((cards) =>
    cards.map((card) => card.getAnimations()[0]?.effect.getTiming().easing),
  );
  expect(easings).toEqual(Array(3).fill('cubic-bezier(0.16, 1, 0.3, 1)'));
  const tilts = await fan.evaluateAll((cards) =>
    cards.map((card) => {
      const [a, b] = getComputedStyle(card).transform.slice('matrix('.length, -1).split(',').map(Number);
      return Math.round((Math.atan2(b, a) * 180) / Math.PI);
    }),
  );
  expect(tilts[0]).toBeLessThan(tilts[1]);
  expect(Number.isNaN(tilts[2]) || tilts[2] === 0).toBe(true);
  await page.getByRole('link', { name: 'Browse designs' }).click();
  await expect(page).toHaveURL(/\/occasions\.html$/);
  expect(problems).toEqual([]);
});

// Moves the mouse to the hero's top left corner and returns the fan's parallax offsets.
const parallaxAfterMouse = async (page) => {
  const box = await page.locator('.hero').boundingBox();
  await page.mouse.move(box.x + 10, box.y + 10);
  return page
    .locator('#heroFan')
    .evaluate((el) => [el.style.getPropertyValue('--px'), el.style.getPropertyValue('--py')]);
};

test('the cursor moves the fan layers on a desktop and leaves them still on a touch screen', async ({
  page,
  browser,
}) => {
  await page.goto('/');
  const [px, py] = await parallaxAfterMouse(page);
  expect(Number(px)).toBeLessThan(0);
  expect(Number(py)).toBeLessThan(0);
  const phone = await (await browser.newContext({ ...devices['Pixel 7'] })).newPage();
  await phone.goto('/');
  expect(await parallaxAfterMouse(phone)).toEqual(['', '']);
});

test('under reduced motion the header, the fan and the parallax do not animate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await parallaxAfterMouse(page)).toEqual(['', '']);
  await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
  await expect(page.locator('.site-header')).toHaveAttribute('data-scrolled', '');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('phone carousel cycles in both directions and keeps template cards in two columns', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/', '/ro/']) {
    await page.goto(path);
    const current = page.locator('#fanCurrent');
    const original = await current.innerText();
    expect(original).toBeTruthy();
    await page.locator('#fanNext').click();
    await expect(current).not.toHaveText(original);
    await page.locator('#fanPrev').click();
    await expect(current).toHaveText(original);
    await expect(page.locator('[data-fan="2"]')).toHaveCount(1);
    expect(await page.locator('#heroCards').evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  }
  await page.goto('/templates.html');
  const cards = page.locator('#feedGrid .feed-card');
  const first = await cards.first().boundingBox();
  const second = await cards.nth(1).boundingBox();
  expect(first.y).toBe(second.y);
  expect(second.x).toBeGreaterThan(first.x);
});
