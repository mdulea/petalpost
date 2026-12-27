// The sample invitation of an occasion page opens from its envelope in a preview and honors reduced motion.
import { expect, test } from '@playwright/test';

test('a mobile occasion opens its sample invitation and skips motion when requested', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ro/invitatii-cununie.html');
  const preview = page.locator('dialog.guestPreview, dialog[open]');
  await page.locator('.example [data-act="sample"]').click();
  await preview.locator('.welcome > .btn').click();
  await expect(preview.locator('.welcome')).toHaveClass(/opening/);
  await preview.locator('.skipOpening').click();
  await expect(preview.locator('.guestDetails h2')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.example [data-act="sample"]').click();
  await preview.locator('.welcome > .btn').click();
  await expect(preview.locator('.guestDetails h2')).toBeVisible();
});
