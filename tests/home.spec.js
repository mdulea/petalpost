// Fails when the shared header or the home page carousel breaks in Chromium. The header checks fail when the English or
// Romanian header misses a link to Occasions, Templates, Guides, the other language, the sign-in page or the editor, a
// home page lacks the Occasions or Templates target, or the header does not shrink from 96px to 60px past 60px of
// scroll, moves the page below it, or misses its 250ms ease-out. The carousel checks fail when it misses one design per
// occasion, the Next and Previous buttons or the arrow keys do not bring a design to the front and announce it, the
// side cards are not faded to 40%, tilted 3 degrees, scaled to 0.95 and inert, the cards do not move on the motion
// sheet's spring or the carousel does not enter on cubic-bezier(0.16, 1, 0.3, 1), a touch swipe of 120px does not show
// the next design or a shorter one does, or the cursor parallax runs on a touch screen or does not run with a mouse.
// Under reduced motion they fail when the header, the carousel or the parallax animate.
// Run: pnpm test:browser tests/home.spec.js
import { devices, expect, test } from '@playwright/test';
import { categoriesFor } from '../public/js/templates.js';
import { watch } from './browser-setup.js';

const HEADERS = [
  {
    path: '/',
    links: [
      ['Occasions', '/occasions.html'],
      ['Templates', '/templates.html'],
      ['Guides', '/invitation-wording.html'],
      ['Română', '/ro/'],
      ['Sign in', '/sign-in.html'],
      ['Make your own', '/editor.html'],
    ],
  },
  {
    path: '/ro/',
    links: [
      ['Ocazii', '/ro/ocazii.html'],
      ['Modele', '/ro/modele.html'],
      ['Ghiduri', '/ro/text-invitatii.html'],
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
    await expect(page.locator('#occasions .chip-link')).toHaveCount(categoriesFor(path === '/' ? 'en' : 'ro').length);
    await expect(page.locator('#templates')).toBeVisible();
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

// The slot, opacity, inert state and transform matrix of every carousel card once no animation runs.
const cards = (page) =>
  page.evaluate(async () => {
    await Promise.allSettled(document.getAnimations().map((a) => a.finished));
    return [...document.querySelectorAll('#carouselTrack > .invite-wrap')].map((card) => ({
      slot: card.getAttribute('data-slot'),
      inert: /** @type {HTMLElement} */ (card).inert,
      opacity: getComputedStyle(card).opacity,
      transform: getComputedStyle(card).transform,
    }));
  });

// The rotation in degrees and the scale of a 2D transform matrix.
const tiltAndScale = (transform) => {
  const [a, b] = transform.slice('matrix('.length, -1).split(',').map(Number);
  return [Math.round((Math.atan2(b, a) * 180) / Math.PI), Math.round(Math.hypot(a, b) * 100) / 100];
};

test('the carousel brings each design to the front on its spring and fades, tilts and disables the side cards', async ({
  page,
}) => {
  const problems = watch(page);
  await page.goto('/');
  const count = categoriesFor('en').length;
  const carousel = page.locator('#carousel');
  await expect(carousel).toHaveCSS('animation-timing-function', 'cubic-bezier(0.16, 1, 0.3, 1)');
  let shown = await cards(page);
  expect(shown.map((c) => c.slot)).toEqual(['0', '1', '2', '2', '-2', '-1']);
  expect(shown.map((c) => c.inert)).toEqual([false, true, true, true, true, true]);
  expect(shown[0].transform).toBe('none');
  expect(shown[0].opacity).toBe('1');
  expect([shown[1].opacity, ...tiltAndScale(shown[1].transform)]).toEqual(['0.4', 3, 0.95]);
  expect([shown[5].opacity, ...tiltAndScale(shown[5].transform)]).toEqual(['0.4', -3, 0.95]);
  const easing = await page
    .locator('#carouselTrack > .invite-wrap')
    .first()
    .evaluate((el) => getComputedStyle(el).transitionTimingFunction);
  expect(easing).toMatch(/^linear\(0[ ,]/);

  await page.getByRole('button', { name: 'Next design' }).click();
  shown = await cards(page);
  expect(shown.map((c) => c.slot)).toEqual(['-1', '0', '1', '2', '2', '-2']);
  await expect(page.locator('#carouselStatus')).toHaveText(`Design 2 of ${count}: Wedding`);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  shown = await cards(page);
  expect(shown.at(-1).slot).toBe('0');
  await expect(page.locator('#carouselStatus')).toHaveText(`Design ${count} of ${count}: Housewarming`);
  await page.getByRole('button', { name: 'Previous design' }).click();
  expect((await cards(page)).at(-2).slot).toBe('0');
  await expect(page.locator('#carouselTrack [data-slot="0"]')).toHaveAttribute('href', /editor\.html\?t=/);
  expect(problems).toEqual([]);
});

// Dispatches a touch drag of dx pixels on the carousel track and returns the front card's index afterwards.
const swipe = (page, dx) =>
  page.evaluate((dx) => {
    const track = document.getElementById('carouselTrack');
    const at = (type, clientX) =>
      track.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX, bubbles: true }));
    at('pointerdown', 300);
    at('pointermove', 300 + dx);
    at('pointerup', 300 + dx);
    return [...track.children].findIndex((card) => card.getAttribute('data-slot') === '0');
  }, dx);

test('a touch swipe of 120px shows the next or previous design and a shorter one does not', async ({ page }) => {
  await page.goto('/');
  expect(await swipe(page, -119)).toBe(0);
  expect(await swipe(page, -120)).toBe(1);
  expect(await swipe(page, 120)).toBe(0);
  expect(await swipe(page, 60)).toBe(0);
});

// Moves the mouse to the hero's top left corner and returns the carousel's parallax offsets.
const parallaxAfterMouse = async (page) => {
  const box = await page.locator('.hero').boundingBox();
  await page.mouse.move(box.x + 10, box.y + 10);
  return page
    .locator('#carousel')
    .evaluate((el) => [el.style.getPropertyValue('--px'), el.style.getPropertyValue('--py')]);
};

test('the cursor moves the carousel layers on a desktop and leaves them still on a touch screen', async ({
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

test('under reduced motion the header, the carousel and the parallax do not animate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.getByRole('button', { name: 'Next design' }).click();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await parallaxAfterMouse(page)).toEqual(['', '']);
  await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
  await expect(page.locator('.site-header')).toHaveAttribute('data-scrolled', '');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
