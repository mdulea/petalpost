// Fails when the gallery of designs breaks in Chromium: a design misses its painted card or its link to its page, the
// occasion, style, color and search filters stop combining or counting the matches, the empty state does not offer to
// clear them, the address loses the occasion, a design's dialog does not open or does not start an invitation, the
// opening does not play from the gallery, or a favorite does not survive a reload, show under Favorites or leave it.
// Run: pnpm test:browser tests/feed.spec.js
import { matchesFilters, templatesFor } from '../public/js/templates.js';
import { expect, test, watch } from './browser-setup.js';

const matches = (lang, filters) =>
  templatesFor(lang).filter((t) => matchesFilters(t, { occasion: 'all', style: 'all', color: 'all', ...filters }));

test('the gallery filters by occasion, style, color and search together and counts the matches', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/templates.html');
  const designs = page.locator('#feedGrid .design:visible');
  const count = page.locator('#feedCount');
  const total = templatesFor('en').length;
  await expect(designs).toHaveCount(total);
  await expect(count).toHaveText(`${total} designs`);
  await expect(page.locator('.design[data-template-id="birthday"] a.sheet')).toHaveAttribute(
    'href',
    '/template.html?t=birthday',
  );

  const weddings = matches('en', { occasion: 'Wedding' });
  await page.getByRole('button', { name: 'Wedding', exact: true }).click();
  await expect(designs).toHaveCount(weddings.length);
  await expect(page).toHaveURL(/\?occasion=Wedding$/);
  await page.selectOption('#color', 'dark');
  await expect(designs).toHaveCount(matches('en', { occasion: 'Wedding', color: 'dark' }).length);
  await page.fill('#search', 'no design has this name');
  await expect(designs).toHaveCount(0);
  await expect(count).toHaveText('0 designs');
  await page.click('#feedClear');
  await expect(designs).toHaveCount(total);
  await expect(page.locator('#feedEmpty')).toBeHidden();
  await expect(page.locator('#search')).toBeFocused();
  await expect(page.locator('.pill[aria-pressed="true"]')).toHaveText('All');
  await page.fill('#search', weddings[0].name);
  await expect(page.locator(`.design[data-template-id="${weddings[0].id}"]`)).toBeVisible();

  await page.goto('/templates.html?occasion=Birthday');
  await expect(designs).toHaveCount(matches('en', { occasion: 'Birthday' }).length);
  expect(problems).toEqual([]);
});

test('the Romanian gallery lists every design and filters by Botez', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/ro/modele.html');
  const designs = page.locator('#feedGrid .design:visible');
  await expect(designs).toHaveCount(templatesFor('ro').length);
  await page.getByRole('button', { name: 'Botez', exact: true }).click();
  await expect(designs).toHaveCount(matches('ro', { occasion: 'Botez' }).length);
  await expect(page.locator('#feedCount')).toContainText(String(matches('ro', { occasion: 'Botez' }).length));
  expect(problems).toEqual([]);
});

test('a design opens in a dialog that starts an invitation, and its opening plays from the gallery', async ({
  page,
}) => {
  const problems = watch(page);
  await page.goto('/templates.html');
  const serena = page.locator('.design[data-template-id="serena"]');
  await serena.locator('[data-act="sample"]').click();
  const modal = page.locator('#modal');
  await modal.locator('.welcome > .btn').click();
  await modal.locator('.skipOpening').click();
  await expect(modal.locator('.guestDetails h2')).toHaveText('Sofia & Luca');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();

  await serena.locator('a.sheet').click();
  await expect(modal.getByRole('heading', { name: 'Serena Rose' })).toBeVisible();
  await modal.getByRole('link', { name: 'Personalize this design' }).click();
  await expect(page).toHaveURL(/\/editor\.html\?t=serena$/);
  await expect(page.locator('#title')).toHaveValue('Sofia & Luca');
  expect(problems).toEqual([]);
});

test('a favorite survives a reload, shows alone under Favorites and leaves it', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/templates.html#favorites');
  const designs = page.locator('#feedGrid .design:visible');
  await expect(designs).toHaveCount(0);
  await expect(page.locator('#favoritesEmpty')).toBeVisible();
  await page.goto('/templates.html');
  const heart = page.locator('.design[data-template-id="serena"] [data-act="favorite"]');
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await page.locator('header.site .hearts').click();
  await expect(page.locator('h1')).toHaveText('Favorites');
  await expect(designs).toHaveCount(1);
  await heart.click();
  await expect(designs).toHaveCount(0);
  await expect(page.locator('#favoritesEmpty')).toBeVisible();
  expect(problems).toEqual([]);
});
