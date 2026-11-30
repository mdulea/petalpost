// Checks that a host saves, changes and removes the update for every party in both languages, that the WhatsApp
// queue has one message per party in the party's language with its personal link and leaves out a revoked link, and
// that personal links and view links show the latest update; that the audiences everyone, attending and no reply
// count their parties and narrow the queue to them, each with its personal link; and that the Messages tab has no
// email, SMS or rich text controls.
// Run: pnpm test:browser tests/party-update.spec.js
import { expect, test } from '@playwright/test';
import { editorStep, newBrowser, newHost } from './browser-setup.js';

const COPY = {
  en: {
    editor: '/editor.html?t=birthday',
    add: 'Add to guest list',
    save: 'Save update',
    remove: 'Remove update',
    saved: 'Update saved.',
    removed: 'Update removed.',
    invalid: 'Enter an update of 1 to 500 characters.',
    whatsapp: 'Send on WhatsApp',
    revoke: 'Revoke personal link',
    greeting: (name) => `Hello, ${name}!`,
    heading: 'Update from the host',
    linkPath: /\/e\/[\w-]+#p=[\w-]+\.[\w-]+$/,
  },
  ro: {
    editor: '/ro/editor.html?t=botez-porumbel',
    add: 'Adaugă pe lista de invitați',
    save: 'Salvează mesajul',
    remove: 'Șterge mesajul',
    saved: 'Mesajul a fost salvat.',
    removed: 'Mesajul a fost șters.',
    invalid: 'Introdu un mesaj de 1 până la 500 de caractere.',
    whatsapp: 'Trimite pe WhatsApp',
    revoke: 'Revocă linkul personal',
    greeting: (name) => `Bună, ${name}!`,
    heading: 'Mesaj nou de la gazdă',
    linkPath: /\/ro\/e\/[\w-]+#p=[\w-]+\.[\w-]+$/,
  },
};

for (const lang of ['en', 'ro']) {
  test(`in ${lang}, a host sends an update to every party and both party links show it`, async ({ browser }) => {
    const copy = COPY[lang];
    const otherLang = lang === 'en' ? 'ro' : 'en';
    const host = await newHost(browser);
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
    await expect(host.page.locator('#partyList li')).toHaveCount(1);
    await host.page.locator('#partyName').fill('Anna & Tom');
    await host.page.locator('#partyLang').selectOption(otherLang);
    await host.page.getByRole('button', { name: copy.add }).click();
    await expect(host.page.locator('#partyList li')).toHaveCount(2);

    await host.page.click('#tab-messages');
    const panel = host.page.locator('#partyUpdate');
    await expect(panel.getByRole('button', { name: copy.remove })).toBeHidden();
    await expect(host.page.locator('#updateQueue li')).toHaveCount(0);
    await host.page.locator('#updateText').fill('   ');
    await panel.getByRole('button', { name: copy.save }).click();
    await expect(host.page.locator('#updateStatus')).toHaveText(copy.invalid);

    await host.page.locator('#updateText').fill('The party starts at 18:00.');
    await panel.getByRole('button', { name: copy.save }).click();
    await expect(host.page.locator('#updateStatus')).toHaveText(copy.saved);
    const update = 'The party starts at 19:00.\nUse the side door.';
    await host.page.locator('#updateText').fill(update);
    await panel.getByRole('button', { name: copy.save }).click();
    await expect(host.page.locator('#updateStatus')).toHaveText(copy.saved);
    await host.page.reload();
    await expect(host.page.locator('#updateText')).toHaveValue(update);

    // Each party gets one message in its own language with its greeting, the update and its personal link.
    await expect(host.page.locator('#updateQueue li')).toHaveCount(2);
    const message = async (name) => {
      const href = await host.page.getByRole('link', { name: `${copy.whatsapp} · ${name}` }).getAttribute('href');
      return new URL(href).searchParams.get('text');
    };
    const local = await message('Familia Radu');
    const link = local.split('\n').at(-1);
    expect(local).toBe([copy.greeting('Familia Radu'), copy.heading, update, link].join('\n'));
    expect(link).toMatch(copy.linkPath);
    const abroad = await message('Anna & Tom');
    const otherCopy = COPY[otherLang];
    const abroadLink = abroad.split('\n').at(-1);
    expect(abroad).toBe([otherCopy.greeting('Anna & Tom'), otherCopy.heading, update, abroadLink].join('\n'));
    expect(abroadLink).toMatch(otherCopy.linkPath);

    // A revoked personal link leaves the queue, because its message would carry a link that no longer works.
    await host.page.click('#tab-guests');
    host.page.once('dialog', (dialog) => dialog.accept());
    await host.page
      .locator('#partyList li')
      .filter({ hasText: 'Anna & Tom' })
      .getByRole('button', { name: copy.revoke })
      .click();
    await expect(host.page.locator('#updateQueue li')).toHaveCount(1);
    await expect(host.page.getByRole('link', { name: `${copy.whatsapp} · Anna & Tom` })).toHaveCount(0);

    const guest = await newBrowser(browser);
    await guest.page.goto(link);
    const shown = guest.page.locator('#personalSections #partyUpdate');
    await expect(shown.getByRole('heading', { name: copy.heading })).toBeVisible();
    await expect(shown.locator('p')).toHaveText(update);
    await expect(guest.page.locator('#personalReply')).toBeVisible();
    const [previewPage] = await Promise.all([
      host.page.context().waitForEvent('page'),
      host.page
        .locator('#partyList li')
        .filter({ hasText: 'Familia Radu' })
        .getByRole('link', { name: lang === 'en' ? 'Preview as this guest' : 'Previzualizează ca acest invitat' })
        .click(),
    ]);
    await expect(previewPage.locator('#personalSections #partyUpdate p')).toHaveText(update);
    const view = previewPage.url();
    await previewPage.close();
    const friend = await newBrowser(browser);
    await friend.page.goto(view);
    await expect(friend.page.locator('#personalSections #partyUpdate p')).toHaveText(update);
    await expect(friend.page.locator('#personalReply')).toHaveCount(0);

    await host.page.click('#tab-messages');
    host.page.once('dialog', (dialog) => dialog.accept());
    await panel.getByRole('button', { name: copy.remove }).click();
    await expect(host.page.locator('#updateStatus')).toHaveText(copy.removed);
    await expect(host.page.locator('#updateText')).toHaveValue('');
    await expect(host.page.locator('#updateQueue li')).toHaveCount(0);
    await friend.page.reload();
    await expect(friend.page.getByRole('heading', { name: copy.greeting('Familia Radu') })).toBeVisible();
    await expect(friend.page.locator('#partyUpdate')).toHaveCount(0);
    expect([...host.problems, ...guest.problems, ...friend.problems]).toEqual([]);
  });
}

test('the host sends the update to everyone, the attending parties or the parties without a reply', async ({
  browser,
}) => {
  const host = await newHost(browser);
  const { page } = host;
  await page.goto('/editor.html?t=birthday');
  await editorStep(page, 'review');
  await page.check('input[name="mode"][value="guestList"]');
  await editorStep(page, 'review');
  await page.click('#publish');
  const manage = page.locator('#trackerLink');
  await expect(manage).toHaveAttribute('href', /manage\.html#/);
  await page.goto(await manage.getAttribute('href'));
  await page.click('#tab-guests');
  await page.locator('#partyName').fill('Familia Radu\nAnna & Tom\nSam');
  await page.getByRole('button', { name: COPY.en.add }).click();
  await expect(page.locator('#partyList li')).toHaveCount(3);
  const links = {};
  for (const name of ['Familia Radu', 'Anna & Tom', 'Sam']) {
    links[name] = await page.locator('#partyList li').filter({ hasText: name }).locator('input[readonly]').inputValue();
  }
  const guests = [];
  for (const [name, attending] of [
    ['Familia Radu', 'yes'],
    ['Anna & Tom', 'no'],
  ]) {
    const guest = await newBrowser(browser);
    guests.push(guest);
    await guest.page.goto(links[name]);
    const reply = guest.page.locator('#personalReply');
    await reply.locator(`input[name="attending"][value="${attending}"]`).check();
    await reply.locator('button[type="submit"]').click();
    await expect(reply.getByRole('status')).toHaveText('Reply sent');
  }

  await page.reload();
  await page.click('#tab-messages');
  const audiences = page.getByRole('group', { name: 'Send the update on WhatsApp to' });
  await expect(audiences).toBeHidden();
  await page.locator('#updateText').fill('Doors open at 19:00.');
  await page.locator('#partyUpdate').getByRole('button', { name: COPY.en.save }).click();
  await expect(page.locator('#updateStatus')).toHaveText(COPY.en.saved);
  await expect(audiences.getByRole('radio', { name: 'Everyone (3)' })).toBeChecked();
  await expect(audiences.getByRole('radio', { name: 'Attending (1)' })).toBeVisible();
  await expect(audiences.getByRole('radio', { name: 'No reply (1)' })).toBeVisible();
  const queued = page.locator('#updateQueue strong');
  await expect(queued).toHaveCount(3);
  expect((await queued.allTextContents()).sort()).toEqual(['Anna & Tom', 'Familia Radu', 'Sam']);

  for (const [audience, name] of [
    ['Attending (1)', 'Familia Radu'],
    ['No reply (1)', 'Sam'],
  ]) {
    await audiences.getByRole('radio', { name: audience }).check();
    await expect(queued).toHaveText([name]);
    const href = await page.getByRole('link', { name: `${COPY.en.whatsapp} · ${name}` }).getAttribute('href');
    expect(new URL(href).searchParams.get('text').split('\n').at(-1)).toBe(links[name]);
  }

  const panel = page.locator('#panel-messages');
  await expect(panel.locator('input[type="email"], input[type="tel"], [contenteditable]')).toHaveCount(0);
  await expect(panel.getByText(/email|SMS/i)).toHaveCount(0);
  expect([...host.problems, ...guests.flatMap((guest) => guest.problems)]).toEqual([]);
});
