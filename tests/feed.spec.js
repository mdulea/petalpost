// Fails when the template feed breaks in Chromium: a card misses its invitation or its link to the template preview,
// the occasion, style and color filters stop combining or counting the matches, the empty state does not offer to show
// every template, the capsule does not end behind the pressed button or misses the motion sheet's spring, or the art
// box misses its 1.5s shimmer before the invitation loads. Under reduced motion they fail when the capsule or the
// shimmer animate.
// Run: pnpm test:browser tests/feed.spec.js
import { expect, test } from '@playwright/test';
import { templatesFor } from '../public/js/templates.js';
import { watch } from './browser-setup.js';

// The capsule's box and the pressed button's box in a filter row, once no transition or animation runs.
const capsuleAndPressed = (page, filter) =>
  page.evaluate(async (filter) => {
    const row = document.querySelector(`.feed-options[data-filter="${filter}"]`);
    await Promise.allSettled(document.getAnimations().map((a) => a.finished));
    const box = (el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x, y, width, height].map(Math.round);
    };
    return [box(row.querySelector('.feed-capsule')), box(row.querySelector('[aria-pressed="true"]'))];
  }, filter);

test('the template feed filters by occasion, style and color together and counts the matches', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/templates.html');
  const cards = page.locator('.feed-card:visible');
  const total = templatesFor('en').length;
  await expect(cards).toHaveCount(total);
  await expect(page.locator('.feed-art .invite')).toHaveCount(total);
  await expect(page.locator('#feedCount')).toHaveText(`Showing ${total} templates`);
  await expect(cards.first().getByRole('link', { name: 'Balloon Bash' })).toHaveAttribute(
    'href',
    '/template.html?t=birthday',
  );

  await page.getByRole('button', { name: 'Wedding', exact: true }).click();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(cards).toHaveCount(6);
  await expect(page.locator('#feedCount')).toHaveText('Showing 6 templates');
  await page.getByRole('button', { name: 'Botanical', exact: true }).click();
  await expect(cards).toHaveCount(0);
  await expect(page.locator('#feedCount')).toHaveText('Showing 0 templates');
  await page.getByRole('button', { name: 'Show all templates' }).click();
  await expect(cards).toHaveCount(total);
  await expect(page.locator('#feedEmpty')).toBeHidden();
  await expect(page.locator('.feed-option[aria-pressed="true"]')).toHaveText(['All', 'All', 'All']);
  expect(problems).toEqual([]);
});

test('the Romanian template feed lists every template and counts in Romanian', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/ro/modele.html');
  await expect(page.locator('#feedCount')).toHaveText(`Se afișează ${templatesFor('ro').length} de modele`);
  await page.getByRole('button', { name: 'Botez', exact: true }).click();
  await expect(page.locator('#feedCount')).toHaveText('Se afișează 4 modele');
  expect(problems).toEqual([]);
});

test('the filter capsule slides behind the pressed button on the motion sheet spring', async ({ page }) => {
  await page.goto('/templates.html');
  let [box, pressed] = await capsuleAndPressed(page, 'style');
  expect(box).toEqual(pressed);
  await page.getByRole('button', { name: 'Cozy', exact: true }).click();
  const capsule = page.locator('.feed-options[data-filter="style"] .feed-capsule');
  await expect(capsule).toHaveCSS('transition-timing-function', /^linear\(0[ ,]/);
  [box, pressed] = await capsuleAndPressed(page, 'style');
  expect(box).toEqual(pressed);
});

test('the art box shimmers on a 1.5s loop until its invitation loads', async ({ page }) => {
  await page.route('**/js/feed.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('/templates.html');
  const art = page.locator('.feed-art').first();
  await expect(art).toHaveCSS('animation-duration', '1.5s');
  await expect(art).toHaveCSS('animation-iteration-count', 'infinite');
});

test('under reduced motion the filter capsule and the shimmer do not animate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/js/feed.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('/templates.html');
  await expect(page.locator('.feed-art').first()).toHaveCSS('animation-name', 'none');
  await page.unroute('**/js/feed.js');
  await page.goto('/templates.html');
  await expect(page.locator('.feed-options[data-filter="color"] .feed-capsule')).toHaveCSS('transition-duration', '0s');
  await page.getByRole('button', { name: 'Sage', exact: true }).click();
  await expect(page.locator('.feed-card:visible').first()).toBeVisible();
  // Reduced motion keeps the color transitions of the pressed and released buttons and removes all movement.
  const moving = await page.evaluate(
    () =>
      document.getAnimations().filter((a) => !/color$/.test(/** @type {CSSTransition} */ (a).transitionProperty ?? ''))
        .length,
  );
  expect(moving).toBe(0);
});
