// Fails when the registry links or the confirmation pass break in the browser, in English and Romanian. Checks: the
// host adds registry links in the Details step up to 10, and publishing stops at an address that is not https and
// focuses it; the guest page shows a card for each link, whose link opens a new tab with noopener and noreferrer and
// shows no amounts; an open-mode guest gets the pass after replying, with the event, the name, the answer and the
// seats, downloads it as a PNG image, and sees it again through the reply edit link; a guest-list party gets the pass
// on its personal link and loses it on withdrawal; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/registry-pass.spec.js
import { expect, test } from '@playwright/test';
import { UI } from '../public/js/i18n.js';
import { editorStep, newBrowser, newHost } from './browser-setup.js';

const LANGS = [
  { lang: 'en', editor: 'editor.html?t=wedding' },
  { lang: 'ro', editor: 'ro/editor.html?t=cununie-verighete' },
];

for (const { lang, editor } of LANGS) {
  const copy = UI[lang];

  test(`in ${lang}, guests open the registry links and download the pass after replying`, async ({ browser }) => {
    const host = await newHost(browser);
    await host.page.goto(editor);
    await host.page.fill('#title', 'Ana & Mihai');
    await editorStep(host.page, 'details');
    await host.page.click('#addRegistryLink');
    await expect(host.page.locator('#registry0-title')).toBeFocused();
    await host.page.fill('#registry0-title', 'Home goods');
    await host.page.fill('#registry0-url', 'http://shop.example/list');
    await host.page.fill('#registry0-note', 'Anything from the kitchen list.');
    await host.page.click('#addRegistryLink');
    await host.page.fill('#registry1-url', 'https://fund.example/honeymoon');
    for (let i = 2; i < 10; i++) await host.page.click('#addRegistryLink');
    await expect(host.page.locator('#addRegistryLink')).toBeDisabled();
    for (let i = 9; i >= 2; i--) {
      await host.page.getByRole('button', { name: copy.registry.link(i + 1).removeLabel }).click();
    }
    await expect(host.page.locator('#registryLinks > li')).toHaveCount(2);

    await editorStep(host.page, 'review');
    await host.page.click('#publish');
    await expect(host.page.locator('#registry0-url')).toBeFocused();
    await expect(host.page.locator('#status')).toHaveText(copy.registry.invalid);
    await host.page.fill('#registry0-url', 'https://shop.example/list');
    await editorStep(host.page, 'review');
    await host.page.click('#publish');
    await expect(host.page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
    const invitation = await host.page.locator('#eventLink').inputValue();

    const guest = await newBrowser(browser);
    await guest.page.goto(invitation);
    const cards = guest.page.locator('#registry .registry-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText('Home goods');
    await expect(cards.first()).toContainText('Anything from the kitchen list.');
    // A link without a title shows its address's host.
    await expect(cards.nth(1).locator('h3')).toHaveText('fund.example');
    const open = cards.first().getByRole('link', { name: copy.registry.openLabel('Home goods') });
    await expect(open).toHaveAttribute('href', 'https://shop.example/list');
    await expect(open).toHaveAttribute('target', '_blank');
    await expect(open).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(guest.page.locator('#registry')).not.toContainText(/[$€%]|\d/);

    await guest.page.fill('#guestName', 'Sam');
    await guest.page.fill('#partySize', '2');
    await guest.page.click('#sendReply');
    await expect(guest.page.locator('#replyOutcome')).toHaveText(copy.guest.replySent);
    const pass = guest.page.locator('#replySaved .pass');
    await expect(pass.locator('.pass-title')).toHaveText('Ana & Mihai');
    await expect(pass.locator('dd').first()).toHaveText('Sam');
    await expect(pass.locator('.pass-line')).toHaveText([copy.pass.attending, copy.pass.seats(2)]);
    await expect(pass.locator('img, canvas, svg')).toHaveCount(0);
    const [download] = await Promise.all([
      guest.page.waitForEvent('download'),
      guest.page.getByRole('button', { name: copy.pass.download }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('ana-mihai-pass.png');
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    expect(Buffer.concat(chunks).subarray(1, 4).toString()).toBe('PNG');
    await expect(guest.page.locator('#replySaved [data-pass] [role="status"]')).toHaveText(copy.pass.downloaded);

    await guest.page.reload();
    await expect(guest.page.locator('#rsvpStatus')).toHaveText(copy.guest.savedReplyShown);
    await expect(pass.locator('.pass-line')).toHaveText([copy.pass.attending, copy.pass.seats(2)]);
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });

  test(`in ${lang}, a guest-list party gets the pass on its personal link until it withdraws`, async ({ browser }) => {
    const host = await newHost(browser);
    await host.page.goto(editor);
    await host.page.fill('#title', 'Ana & Mihai');
    await editorStep(host.page, 'review');
    await host.page.check('input[name="mode"][value="guestList"]');
    await host.page.click('#publish');
    await expect(host.page.locator('#trackerLink')).toHaveAttribute('href', /manage\.html#/);
    await host.page.goto(await host.page.locator('#trackerLink').getAttribute('href'));
    await host.page.click('#tab-guests');
    await host.page.locator('#partyName').fill('Familia Radu');
    await host.page.locator('#partyLang').selectOption(lang);
    await host.page.locator('#addParty button[type="submit"]').click();
    const row = host.page.locator('#partyList > li').filter({ hasText: 'Familia Radu' });
    await expect(row).toBeVisible();
    const personal = await row.locator('input[readonly]').first().inputValue();

    const guest = await newBrowser(browser);
    await guest.page.goto(personal);
    const form = guest.page.locator('#personalReply');
    const pass = guest.page.locator('#personalSections [data-pass]');
    await expect(pass).toBeHidden();
    await form.locator('#personalSeats').fill('3');
    await form.locator('button[type="submit"]').click();
    await expect(form.getByRole('status')).toHaveText(copy.guest.replySent);
    await expect(pass.locator('dd').first()).toHaveText('Familia Radu');
    await expect(pass.locator('.pass-line')).toHaveText([copy.pass.attending, copy.pass.seats(3)]);
    guest.page.once('dialog', (dialog) => dialog.accept());
    await form.getByRole('button', { name: copy.personal.withdraw }).click();
    await expect(pass).toBeHidden();
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });
}
