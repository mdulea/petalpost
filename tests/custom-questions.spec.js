// Fails when the RSVP step or the custom questions break in the browser, in English and Romanian. Checks: the RSVP
// step holds the sub-events, the menu and the questions, and its guest preview of the reply form follows each edit;
// the host adds questions up to 3 and removes them; an open-mode guest answers a question, a blank answer stays
// optional, and the reply edit link shows the answer again; the management page lists each answer, and its CSV has a
// column for each question; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/custom-questions.spec.js
import { expect, test } from '@playwright/test';
import { UI } from '../public/js/i18n.js';
import { editorStep, newBrowser, newHost } from './browser-setup.js';

const LANGS = [
  { lang: 'en', editor: 'editor.html?t=wedding' },
  { lang: 'ro', editor: 'ro/editor.html?t=cununie-verighete' },
];

// The text of the downloaded CSV after the click on selector.
async function csvText(page, selector) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

test('the RSVP step holds the sub-events, the menu and the questions, and its guest preview follows them', async ({
  page,
}) => {
  await page.goto('editor.html?t=wedding');
  await editorStep(page, 'details');
  await expect(page.locator('#addSubEvent')).toBeHidden();
  await page.click('#stepNext');
  await expect(page.locator('#steps [aria-current="step"]')).toHaveAttribute('data-step', 'rsvp');
  await expect(page.locator('[data-step-panel="rsvp"]')).toBeFocused();
  const preview = page.locator('#rsvpPreview');
  await expect(preview).toBeVisible();
  await expect(preview.getByRole('textbox')).toBeDisabled();
  await expect(preview.getByRole('textbox')).toHaveCount(1);

  await page.click('#addQuestion');
  await expect(page.locator('#question0')).toBeFocused();
  await page.fill('#question0', 'Which song gets you dancing?');
  await expect(preview.getByLabel('Which song gets you dancing?')).toBeVisible();
  await page.click('#addQuestion');
  await page.click('#addQuestion');
  await expect(page.locator('#addQuestion')).toBeDisabled();
  await expect(preview.getByLabel(UI.en.questions.untitled(3))).toBeVisible();
  await page.getByRole('button', { name: UI.en.questions.question(3).removeLabel }).click();
  await expect(page.locator('#question1')).toBeFocused();
  await expect(page.locator('#addQuestion')).toBeEnabled();
  await expect(preview.getByRole('textbox')).toHaveCount(3);

  await page.click('#addMenuOption');
  await page.locator('#menuOptions input').fill('Vegetarian');
  await expect(preview.getByRole('group', { name: UI.en.menu.legend }).getByLabel('Vegetarian')).toBeVisible();
  await page.click('#addSubEvent');
  await page.locator('#sub0-name').fill('Civil ceremony');
  await expect(preview.getByRole('group', { name: 'Civil ceremony' })).toBeVisible();

  await page.click('#stepNext');
  await expect(preview).toBeHidden();
  // The editor saves the draft 250ms after the last change, so the reload waits for the save.
  await expect.poll(() => page.evaluate(() => JSON.stringify(localStorage))).toContain('Which song gets you dancing?');
  await page.reload();
  await editorStep(page, 'rsvp');
  await expect(page.locator('#question0')).toHaveValue('Which song gets you dancing?');
});

for (const { lang, editor } of LANGS) {
  test(`in ${lang}, an open-mode guest answers a question and the management page shows the answer`, async ({
    browser,
  }) => {
    const question = lang === 'ro' ? 'Ce melodie te scoate la dans?' : 'Which song gets you dancing?';
    const host = await newHost(browser);
    await host.page.goto(editor);
    await host.page.fill('#title', 'Ana & Mihai');
    await editorStep(host.page, 'rsvp');
    await host.page.click('#addQuestion');
    await host.page.fill('#question0', question);
    await host.page.click('#addQuestion');
    await host.page.fill('#question1', 'Arrival time');
    await editorStep(host.page, 'review');
    await host.page.click('#publish');
    await expect(host.page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
    const invitation = await host.page.locator('#eventLink').inputValue();
    const manage = await host.page.locator('#trackerLink').getAttribute('href');

    const guest = await newBrowser(browser);
    await guest.page.goto(invitation);
    const form = guest.page.locator('#rsvpForm');
    await guest.page.fill('#guestName', 'Sam');
    await form.getByLabel(question).fill('Dancing Queen');
    await guest.page.click('#sendReply');
    await expect(guest.page.locator('#replyOutcome')).toHaveText(UI[lang].guest.replySent);
    await guest.page.reload();
    await expect(guest.page.locator('#rsvpStatus')).toHaveText(UI[lang].guest.savedReplyShown);
    await expect(form.getByLabel(question)).toHaveValue('Dancing Queen');
    await expect(form.getByLabel('Arrival time')).toHaveValue('');

    await host.page.goto(manage);
    await host.page.click('#tab-guests');
    await expect(host.page.locator('#responseList > li')).toContainText(`${question} Dancing Queen`);
    await expect(host.page.locator('#responseList > li')).not.toContainText('Arrival time');
    const [header, row] = (await csvText(host.page, '#downloadCsv')).split('\r\n');
    const separator = UI[lang].csv.separator;
    expect(header).toContain(`${separator}${question}${separator}Arrival time${separator}`);
    expect(row).toContain(`${separator}Dancing Queen${separator}${separator}`);
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });
}
