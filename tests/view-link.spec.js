// Checks sharing, clipboard fallback, and the invitation shown by view links in both languages.
// Run: pnpm test:browser tests/view-link.spec.js
import { expect, test } from '@playwright/test';
import { editorStep, newBrowser, newHost, replyStatus } from './browser-setup.js';

const COPY = {
  en: {
    editor: '/editor.html?t=birthday',
    add: 'Add to guest list',
    greeting: 'Hello, Familia Radu!',
    sent: 'Reply sent',
    showFriend: 'Show a friend',
    viewShared: 'View link shared.',
    viewCopied: 'View link copied.',
    regenerate: 'Regenerate personal link',
    regenerated: 'Personal link regenerated.',
    unavailable: 'This link no longer works. Ask the host for a new one.',
  },
  ro: {
    editor: '/ro/editor.html?t=botez-porumbel',
    add: 'Adaugă pe lista de invitați',
    greeting: 'Bună, Familia Radu!',
    sent: 'Răspuns trimis',
    showFriend: 'Arată invitația unui prieten',
    viewShared: 'Linkul de vizualizare a fost trimis.',
    viewCopied: 'Linkul de vizualizare a fost copiat.',
    regenerate: 'Generează un link personal nou',
    regenerated: 'Noul link personal a fost generat.',
    unavailable: 'Acest link nu mai funcționează. Cere-i gazdei un link nou.',
  },
};

for (const lang of ['en', 'ro']) {
  test(`in ${lang}, a guest shares the invitation through a read-only view link`, async ({ browser }) => {
    const copy = COPY[lang];
    const options = { permissions: ['clipboard-read', 'clipboard-write'] };
    const host = await newHost(browser, options);
    await host.page.goto(copy.editor);
    await editorStep(host.page, 'review');
    await host.page.check('input[name="mode"][value="guestList"]');
    await editorStep(host.page, 'design');
    await host.page.fill('#title', 'Daria');
    await editorStep(host.page, 'review');
    await host.page.click('#publish');
    const manage = host.page.locator('#trackerLink');
    await expect(manage).toHaveAttribute('href', /manage\.html#/);
    await host.page.goto(await manage.getAttribute('href'));
    await host.page.click('#tab-guests');
    await host.page.locator('#partyName').fill('Familia Radu');
    await host.page.getByRole('button', { name: copy.add }).click();
    const row = host.page.locator('#partyList li').filter({ hasText: 'Familia Radu' });
    const link = await row.getByRole('textbox', { name: / · Familia Radu$/ }).inputValue();

    const guest = await newBrowser(browser, options);
    await guest.page.addInitScript((useShareSheet) => {
      const counts = /** @type {any} */ (window);
      counts.signCalls = 0;
      const originalSign = crypto.subtle.sign.bind(crypto.subtle);
      crypto.subtle.sign = (...args) => {
        counts.signCalls += 1;
        return originalSign(...args);
      };
      Object.defineProperty(navigator, 'share', {
        value: useShareSheet ? ({ url }) => navigator.clipboard.writeText(url) : undefined,
      });
    }, lang === 'en');
    await guest.page.goto(link);
    const form = guest.page.locator('#personalReply');
    await expect(form).toBeVisible();
    // Guest visits skip host template picker rendering and defer view-link derivation until share.
    await expect(guest.page.locator('#picker .picker-item')).toHaveCount(0);
    expect(await guest.page.evaluate(() => /** @type {any} */ (window).signCalls)).toBe(0);
    await form.locator('[name="note"]').fill('Fără nuci');
    await form.locator('button[type="submit"]').click();
    await expect(replyStatus(form)).toHaveText(copy.sent);

    await guest.page.getByRole('button', { name: copy.showFriend }).click();
    await expect(guest.page.getByText(lang === 'en' ? copy.viewShared : copy.viewCopied)).toBeVisible();
    expect(await guest.page.evaluate(() => /** @type {any} */ (window).signCalls)).toBe(1);
    const view = await guest.page.evaluate(() => navigator.clipboard.readText());
    expect(view).toMatch(/\/e\/[\w-]+#v=[\w-]+\.[\w-]+$/);
    const friend = await newBrowser(browser);
    await friend.page.goto(view);
    await expect(friend.page.getByRole('heading', { name: copy.greeting })).toBeVisible();
    await expect(friend.page.locator('#previewCard .invite-title')).toHaveText('Daria');
    await expect(friend.page.locator('#personalReply')).toHaveCount(0);
    await expect(friend.page.locator('#rsvpForm')).toBeHidden();
    await expect(friend.page.getByText('Fără nuci')).toHaveCount(0);
    await expect(friend.page.getByRole('button', { name: copy.showFriend })).toHaveCount(0);

    await friend.page.goto(link.replace('#p=', '#v='));
    await expect(friend.page.getByText(copy.unavailable)).toBeVisible();
    await expect(friend.page.locator('#previewCard')).toBeHidden();
    await expect(friend.page.getByRole('heading', { name: copy.greeting })).toHaveCount(0);

    host.page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: copy.regenerate }).click();
    await expect(host.page.locator('#partyStatus')).toHaveText(copy.regenerated);
    await friend.page.goto(view);
    await expect(friend.page.getByText(copy.unavailable)).toBeVisible();
    await expect(friend.page.locator('#previewCard')).toBeHidden();
    await expect(friend.page.getByRole('heading', { name: copy.greeting })).toHaveCount(0);
    expect([...host.problems, ...guest.problems, ...friend.problems]).toEqual([]);
  });
}
