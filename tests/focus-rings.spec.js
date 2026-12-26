// Covers the focus rings: a click on a radio button or checkbox draws none, the keyboard draws one ring on the control,
// a picked swatch shows the keyboard focus, and a text field shows its ring on a click.
// Run: pnpm test:browser tests/focus-rings.spec.js
import { editorTab, expect, newBrowser, newHost, publish, openGuest, test } from './browser-setup.js';

const WINE = 'rgb(132, 33, 62)';
// The outline of an element as drawn: its width and color, or none.
const ring = (locator) =>
  locator.evaluate((element) => {
    const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(element);
    return outlineStyle === 'none' ? 'none' : `${outlineWidth} ${outlineColor}`;
  });

test('a click on a reply option draws no ring, and the arrow keys draw one around the option', async ({ browser }) => {
  const host = await newHost(browser);
  const { invitation } = await publish(host.page, 'Focus rings');
  const { page: guest } = await newBrowser(browser);
  await openGuest(guest, invitation, 'openReply');
  const options = guest.locator('.decisions label');
  const inputs = guest.locator('.decisions input');
  await options.nth(1).click();
  await expect(inputs.nth(1)).toBeFocused();
  expect([await ring(options.nth(1)), await ring(inputs.nth(1))]).toEqual(['none', 'none']);
  await guest.keyboard.press('ArrowLeft');
  await expect(inputs.nth(0)).toBeFocused();
  expect([await ring(options.nth(0)), await ring(inputs.nth(0))]).toEqual([`2px ${WINE}`, 'none']);
});

test('in the editor, a checkbox and a picked swatch show the focus only from the keyboard', async ({ page }) => {
  await page.goto('editor.html?t=wedding');
  await page.click('#title');
  expect(await ring(page.locator('#title'))).toBe(`2px ${WINE}`);

  await editorTab(page, 'rsvp');
  const collect = page.locator('#collect');
  await collect.click();
  await expect(collect).toBeFocused();
  expect(await ring(collect)).toBe('none');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(collect).toBeFocused();
  expect(await ring(collect)).toBe(`2px ${WINE}`);

  await editorTab(page, 'design');
  const swatch = page.locator('.swatch[data-value^="accent:#"]').nth(2);
  await swatch.click();
  await expect(swatch).toHaveAttribute('aria-pressed', 'true');
  const picked = await ring(swatch);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(swatch).toBeFocused();
  expect(await ring(swatch)).toBe(`2px ${WINE}`);
  expect(picked).not.toBe(`2px ${WINE}`);
});
