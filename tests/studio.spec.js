// Fails when the desktop editor studio breaks. Checks: from 1100px wide the Text style panel sits in the right column
// and moves back into the Design step on a narrower window; a click on a text block of the card picks it, frames it
// and moves to its field, and the text blocks list picks a block too; undo and redo step through a change, and the
// saved status follows; the zoom steps the canvas from 50% to 150%; the device buttons show the card in a phone frame,
// and Review & share opens the Review step at the desktop size; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/studio.spec.js
import { expect, test, watch } from './browser-setup.js';

test('the Text style panel sits in the right column of the studio and in the Design step below it', async ({
  page,
}) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  await expect(page.locator('#studioProps #style-panel')).toBeVisible();
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(page.locator('#studioProps #style-panel')).toHaveCount(0);
  await expect(page.locator('[data-step-panel="design"] #style-panel')).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator('#studioProps #style-panel')).toBeVisible();
  expect(problems).toEqual([]);
});

test('a text block picked on the card or in the list is framed, and its field gets the focus', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  await page.locator('#previewCard .invite-title').click();
  await expect(page.locator('#title')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Event name' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#previewCard .invite-title')).toHaveAttribute('data-selected', '');
  await expect(page.locator('#previewCard [data-selected]')).toHaveCount(1);

  await page.getByRole('button', { name: 'Short note' }).click();
  await expect(page.getByRole('button', { name: 'Short note' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Event name' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#previewCard .invite-message')).toHaveAttribute('data-selected', '');
  await expect(page.locator('#previewCard .invite-title')).not.toHaveAttribute('data-selected', '');
  expect(problems).toEqual([]);
});

test('undo and redo step through a change of the invitation', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  const title = page.locator('#previewCard .invite-title');
  const before = await page.locator('#title').inputValue();
  const undo = page.getByRole('button', { name: 'Undo' });
  const redo = page.getByRole('button', { name: 'Redo' });
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();
  await page.fill('#title', 'Elena & Toma');
  await expect(title).toHaveText('Elena & Toma');
  // A pause of 400ms ends the step.
  await expect(undo).toBeEnabled();
  await expect(page.locator('#studioSaved')).toHaveText('Saved');
  await undo.click();
  await expect(page.locator('#title')).toHaveValue(before);
  await expect(title).toHaveText(before);
  await expect(undo).toBeDisabled();
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(page.locator('#title')).toHaveValue('Elena & Toma');
  await expect(title).toHaveText('Elena & Toma');
  await expect(redo).toBeDisabled();
  expect(problems).toEqual([]);
});

test('the zoom and the device buttons change the canvas, and Review & share opens the Review step', async ({
  page,
}) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  const main = page.locator('main');
  const level = page.locator('#zoomLevel');
  await expect(level).toHaveText('100%');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(level).toHaveText('110%');
  expect(await main.evaluate((el) => el.style.getPropertyValue('--zoom'))).toBe('1.1');
  const zoomOut = page.getByRole('button', { name: 'Zoom out' });
  for (let step = 0; step < 6; step++) await zoomOut.click();
  await expect(level).toHaveText('50%');
  await expect(zoomOut).toBeDisabled();

  const phone = page.getByRole('button', { name: 'Phone preview' });
  await phone.click();
  await expect(phone).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Desktop preview' })).toHaveAttribute('aria-pressed', 'false');
  await expect(main).toHaveAttribute('data-device', 'phone');
  const card = await page.locator('#previewCard').boundingBox();
  expect(card.width).toBeLessThan(420);

  await page.getByRole('button', { name: 'Review & share' }).click();
  await expect(main).toHaveAttribute('data-step', 'review');
  await expect(main).toHaveAttribute('data-device', 'desktop');
  await expect(page.locator('#publish')).toBeVisible();
  expect(problems).toEqual([]);
});
