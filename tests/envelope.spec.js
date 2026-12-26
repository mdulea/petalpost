// Fails when the editor's Envelope tab breaks. Checks: the tab shows the template's default envelope style in English
// and Romanian; each choice of paper, lining, wax and emblem changes the envelope on the stage and marks its control;
// "Show lining" lifts the flap and a new wax color closes it; the initials emblem shows the up to three initials the
// host types, not the event name; Match design returns to the template's style; a reload keeps the choices, and a
// republish keeps the published envelope style with its initials; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/envelope.spec.js
import { PAPER, WAX, templateEnvelope } from '../public/js/envelope.js';
import { UI } from '../public/js/i18n.js';
import { getTemplate } from '../public/js/templates.js';
import { editorTab, expect, newHost, test, watch } from './browser-setup.js';

const swatch = (page, property, value) => page.locator(`[data-act="swatch"][data-value="${property}:${value}"]`);
const envelope = (page) => page.locator('.stagePaper .envelope');

// Fails unless the envelope on the stage and the controls of the tab show style.
async function expectStyle(page, { color, liner, seal, emblem }) {
  await expect(envelope(page)).toHaveAttribute('style', `--paper-color:${PAPER[color]};--wax:${WAX[seal]}`);
  await expect(envelope(page).locator('.lining')).toHaveClass(`lining ${liner}`);
  await expect(swatch(page, 'color', color)).toHaveAttribute('aria-pressed', 'true');
  await expect(swatch(page, 'seal', seal)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#envelope-liner')).toHaveValue(liner);
  await expect(page.locator('#envelope-emblem')).toHaveValue(emblem);
}

for (const editor of ['editor.html', 'ro/editor.html']) {
  test(`${editor} shows the template's default envelope style`, async ({ page }) => {
    await page.goto(`${editor}?t=wedding`);
    await expect(envelope(page)).toHaveCount(0);
    await editorTab(page, 'envelope');
    await expectStyle(page, templateEnvelope(getTemplate('wedding')));
  });
}

test('each choice changes the envelope, and Match design returns to the template style', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  await page.fill('#title', 'Elena & Toma');
  await editorTab(page, 'envelope');
  await page.selectOption('#envelope-liner', 'floral');
  await swatch(page, 'color', 'rose').click();
  await expect(swatch(page, 'color', 'rose')).toBeFocused();
  await page.selectOption('#envelope-emblem', 'laurel');
  await page.click('[data-act="liner"]');
  await expect(page.locator('.stagePaper')).toHaveClass(/showLiner/);
  await expect(page.locator('[data-act="liner"]')).toHaveText(UI.en.studio.closeFlap);
  await swatch(page, 'seal', 'burgundy').click();
  await expect(page.locator('.stagePaper')).not.toHaveClass(/showLiner/);
  await expectStyle(page, { color: 'rose', liner: 'floral', seal: 'burgundy', emblem: 'laurel' });
  await expect(page.locator('#sealInitials')).toHaveCount(0);

  await page.selectOption('#envelope-emblem', 'initial');
  await expect(envelope(page).locator('.seal')).toHaveText('ET');
  await page.fill('#sealInitials', 'E&T');
  await expect(envelope(page).locator('.seal')).toHaveText('E&T');
  await page.locator('#sealInitials').pressSequentially('X');
  await expect(page.locator('#sealInitials')).toHaveValue('E&T');
  // A new event name leaves the initials as the host typed them.
  await editorTab(page, 'text');
  await page.fill('#title', 'Mara & Ion');
  await editorTab(page, 'envelope');
  await expect(envelope(page).locator('.seal')).toHaveText('E&T');

  await page.click('[data-act="match"]');
  await expectStyle(page, templateEnvelope(getTemplate('wedding')));
  expect(problems).toEqual([]);
});

test('a reload keeps the envelope style, and a republish keeps the published one', async ({ browser }) => {
  const { page, problems } = await newHost(browser);
  await page.goto('editor.html?t=birthday');
  await editorTab(page, 'envelope');
  await swatch(page, 'color', 'blue').click();
  await page.selectOption('#envelope-emblem', 'initial');
  await page.fill('#sealInitials', 'MT');
  await page.selectOption('#envelope-emblem', 'flower');
  // The editor saves the draft 250ms after the last change.
  await expect
    .poll(() => page.evaluate(() => Object.values(localStorage).some((v) => v.includes('"emblem":"flower"'))))
    .toBe(true);
  await page.reload();
  await editorTab(page, 'envelope');
  await expect(swatch(page, 'color', 'blue')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#envelope-emblem')).toHaveValue('flower');
  await editorTab(page, 'share');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
  const id = (await page.locator('#eventLink').getAttribute('href')).split('/').pop();
  await editorTab(page, 'text');
  await page.fill('#title', 'Mia turns eight');
  await editorTab(page, 'share');
  await page.click('#publish');
  await expect(page.locator('#publishStatus')).toHaveText('Changes published');
  const published = await (await page.request.get(`/api/events/${id}`)).json();
  expect([published.d.title, published.d.envelope]).toEqual([
    'Mia turns eight',
    { color: 'blue', emblem: 'flower', initials: 'MT' },
  ]);
  expect(problems).toEqual([]);
});
