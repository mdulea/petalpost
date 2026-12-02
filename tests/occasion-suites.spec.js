// The mobile occasion envelope opens once and honors reduced motion.
import { expect, test } from '@playwright/test';

test('a mobile occasion opens its sample invitation and skips motion when requested', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ro/invitatii-cununie.html');
  const stage = page.locator('.occasion-envelope');
  const open = stage.getByRole('button', { name: 'Deschide invitația' });
  await expect(open).toBeVisible();
  await expect(open).not.toBeFocused();
  await open.click();
  await expect(open).toHaveCount(0);
  await expect(stage.locator('[data-occasion-template]')).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(open).toHaveCount(0);
  await expect(stage.locator('.invite-title')).toBeVisible();
});
