import { readFile } from 'node:fs/promises';
import { UI } from '../public/js/i18n.js';
import { getTemplate } from '../public/js/templates.js';
import { editorTab, expect, expectGuestHeadings, newBrowser, test, watch } from './browser-setup.js';

const act = (page, name) => page.locator(`main [data-act="${name}"]`).filter({ visible: true }).first();

const savedDraft = (page) => page.evaluate(() => localStorage.getItem('petalpost:draft'));

async function openPreview(page) {
  await page.click('.studioHead [data-act="preview"]');
  const preview = page.locator('dialog#modal');
  await preview.locator('.welcome > .btn').click();
  await preview.locator('.skipOpening').click();
  await expect(preview.locator('.guestDetails h1')).toBeFocused();
  return preview;
}

test('the tabs walk from the text to sharing and show the fields of each step', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  const current = page.locator('.tabs [aria-pressed="true"]');
  const next = page.locator('.panelFoot button');
  await expect(current).toHaveText('Text');
  await expect(page.locator('#title')).toBeVisible();
  await next.click();
  await expect(current).toHaveText('Design');
  await expect(page.locator('#templateName')).toHaveText(getTemplate('wedding').name);
  await expect(page.locator('main select, input[type="file"], input[type="color"]')).toHaveCount(0);
  await next.click();
  await expect(current).toHaveText('Details');
  await page.fill('#venue', 'The Glasshouse');
  await next.click();
  await expect(current).toHaveText('RSVP');
  await expect(page.locator('#collect')).toBeChecked();
  await next.click();
  await expect(current).toHaveText('Envelope');
  await expect(next).toHaveText('Share');
  await next.click();
  const sheet = page.getByRole('dialog', { name: UI.en.share.heading });
  await expect(sheet.locator('#publish')).toBeVisible();

  await expect(sheet.locator('#shareChecks li')).toHaveCount(3);
  await expect(sheet.locator('#shareChecks')).not.toContainText('The Glasshouse');
  await sheet.getByRole('button', { name: `${UI.en.share.edit}: ${getTemplate('wedding').defaults.title}` }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('#title')).toBeFocused();
  expect(problems).toEqual([]);
});

test('a press on a text of the card moves to its field', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  await editorTab(page, 'design');
  const card = page.locator('.stagePaper canvas');
  const pressAt = async (share) => {
    const box = await card.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * share);
  };
  const found = new Set();
  for (let share = 0.15; share < 0.95; share += 0.02) {
    await pressAt(share);
    const id = await page.evaluate(() => document.activeElement.id);
    if (id) found.add(id);
  }
  expect([...found]).toEqual(expect.arrayContaining(['eyebrow', 'title', 'hosts', 'date', 'venue', 'message']));
  expect(problems).toEqual([]);
});

test('undo and redo step through a change of a field, a list and the design', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  const title = page.locator('#title');
  const before = await title.inputValue();
  const undo = page.getByRole('button', { name: 'Undo' });
  const redo = page.getByRole('button', { name: 'Redo' });
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();
  await title.fill('Elena & Toma');
  await expect(page.locator('#status')).toHaveText('Saved');
  await undo.click();
  await expect(title).toHaveValue(before);
  await expect(undo).toBeDisabled();
  await redo.click();
  await expect(title).toHaveValue('Elena & Toma');
  await expect(redo).toBeDisabled();

  await editorTab(page, 'design');
  await act(page, 'change').click();
  await page.locator('#modal [data-act="switch"][data-value="serena"]').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#templateName')).toHaveText(getTemplate('serena').name);
  await editorTab(page, 'text');
  await expect(title).toHaveValue('Elena & Toma');
  await editorTab(page, 'details');
  await page.click('[data-act="add"][data-value="subEvents"]');
  await expect(page.locator('#subEvents .sub')).toHaveCount(1);
  await undo.click();
  await expect(page.locator('#subEvents .sub')).toHaveCount(0);
  await undo.click();
  await editorTab(page, 'design');
  await expect(page.locator('#templateName')).toHaveText(getTemplate('wedding').name);
  expect(problems).toEqual([]);
});

test('an accent and an edited text survive a reload, and Reset text brings the sample wording back', async ({
  page,
}) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  const sample = await page.locator('#title').inputValue();
  await page.fill('#title', 'Ana and Luca');
  await editorTab(page, 'design');
  const accent = page.locator('.swatch[data-value^="accent:#"]').nth(2);
  await accent.click();
  await expect(accent).toHaveAttribute('aria-pressed', 'true');
  const hex = (await accent.getAttribute('data-value')).slice('accent:'.length);
  await expect.poll(() => savedDraft(page)).toContain(hex);
  await page.reload();
  await expect(page.locator('#title')).toHaveValue('Ana and Luca');
  await expect(page.locator('.stagePaper canvas')).toHaveAttribute('aria-label', /^Ana and Luca,/);
  const reset = act(page, 'reset');
  await reset.press('Enter');
  await expect(reset).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.studioHelp a')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(reset).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#form .row a')).toBeFocused();
  await expect(page.locator('#title')).toHaveValue(sample);
  await expect(page.locator('#notice')).toHaveText(UI.en.editor.resetDone);
  await act(page, 'undo').click();
  await expect(page.locator('#title')).toHaveValue('Ana and Luca');
  await act(page, 'redo').click();
  await expect(page.locator('#title')).toHaveValue(sample);
  await editorTab(page, 'design');
  await expect(accent).toHaveAttribute('aria-pressed', 'true');
  expect(problems).toEqual([]);
});

test('Guest preview opens the draft from its envelope, and its reply records nothing', async ({ browser }) => {
  const { page, problems } = await newBrowser(browser);
  const sent = [];
  await page.goto('editor.html?t=wedding');
  await page.fill('#title', 'Elena & Toma');
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) sent.push(request.url());
  });
  const preview = await openPreview(page);
  await expect(preview.locator('.guestDetails h1')).toHaveText('Elena & Toma');
  await expectGuestHeadings(preview, 'Elena & Toma', ['Will you be there?']);
  await preview.locator('[name="attending"][value="yes"]').check();
  await preview.getByRole('button', { name: UI.en.guestCard.tryReply }).click();
  await expect(preview.getByRole('alert')).toHaveText('Enter your name.');
  await expect(preview.getByLabel(UI.en.guestCard.name)).toBeFocused();
  await preview.getByLabel(UI.en.guestCard.name).fill('Sam');
  await preview.getByRole('button', { name: UI.en.guestCard.tryReply }).click();
  await expect(preview.locator('.replyDone')).toContainText(UI.en.guestCard.previewNote);
  await expect(preview.locator('.replyDone')).toBeFocused();
  await expectGuestHeadings(preview, 'Elena & Toma', ['Preview complete']);
  await preview.getByRole('button', { name: UI.en.guestCard.back }).click();
  await expect(preview).toBeHidden();

  await editorTab(page, 'rsvp');
  await page.uncheck('#collect');
  await expect(page.locator('#restricted, #deadline, #menu, #questions')).toHaveCount(0);
  const eventOnly = await openPreview(page);
  await expect(eventOnly.locator('.guestDetails')).toHaveClass(/eventOnly/);
  await expect(eventOnly.locator('form')).toHaveCount(0);
  await expectGuestHeadings(eventOnly, 'Elena & Toma', []);
  expect(sent).toEqual([]);
  expect(problems).toEqual([]);
});

test('the PNG and the animated invitation download without an account', async ({ page, browser }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  await page.fill('#title', 'Elena & Toma');
  await act(page, 'enlarge').click();
  await expect(page.locator('#modal.fullCard canvas')).toHaveAttribute('aria-label', /^Elena & Toma,/);
  await page.keyboard.press('Escape');
  await editorTab(page, 'share');
  const save = async (format) => {
    await page.check(`#shareForm [value="${format}"]`);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#shareFile')]);
    return { name: download.suggestedFilename(), path: await download.path() };
  };
  const png = await save('image');
  expect(png.name).toBe('elena-toma.png');
  const image = await readFile(png.path);
  expect(image.subarray(1, 4).toString()).toBe('PNG');
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1600, 2400]);
  await expect(page.locator('#notice')).toHaveText('Invite downloaded.');

  const keepsake = await save('animated');
  expect(keepsake.name).toMatch(/\.html$/);
  await expect(page.locator('#notice')).toHaveText(UI.en.share.animatedSaved);
  const html = await readFile(keepsake.path, 'utf8');

  const context = await browser.newContext({ offline: true });
  const reader = await context.newPage();
  const readerProblems = watch(reader);
  const requests = [];
  reader.on('request', (request) => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
  });
  await reader.setContent(html);
  await reader.locator('.welcome > .btn').click();
  await reader.locator('.skipOpening').click();
  await expect(reader.locator('.guestDetails h1')).toHaveText('Elena & Toma');
  await expect(reader.locator('form')).toHaveCount(0);
  expect(html).not.toMatch(/url\(['"]?\.\.\//);
  const faces = await reader.evaluate(() =>
    Promise.all(
      ['400 16px DM', '500 16px Reader', '16px Script'].map((font) =>
        document.fonts.load(font).then((loaded) => loaded.map(({ status }) => status)),
      ),
    ),
  );
  expect(faces).toEqual([['loaded'], ['loaded'], ['loaded']]);
  expect(requests).toEqual([]);
  expect([...problems, ...readerProblems]).toEqual([]);
});
