import { UI } from '../public/js/i18n.js';
import {
  accept,
  editorTab,
  expect,
  manageParty,
  newBrowser,
  newHost,
  openGuest,
  openTracker,
  publish,
  replyStatus,
  signIn,
  signInOnPage,
  test,
} from './browser-setup.js';

const COPY = {
  en: {
    editor: '/editor.html?t=birthday',
    saveDeadline: 'Save deadline',
    clearDeadline: 'Clear deadline',
    deadlineSaved: 'RSVP deadline saved.',
    deadlineCleared: 'RSVP deadline cleared. Replies are open.',
    sent: 'Reply sent',
    updated: 'Reply updated',
    closed: /Replies are closed/,
    editReply: 'Edit reply',
    saveReply: 'Save reply',
    replySaved: 'Reply saved.',
  },
  ro: {
    editor: '/ro/editor.html?t=botez-porumbel',
    saveDeadline: 'Salvează termenul',
    clearDeadline: 'Șterge termenul',
    deadlineSaved: 'Termenul de confirmare a fost salvat.',
    deadlineCleared: 'Termenul de confirmare a fost șters. Confirmările sunt deschise.',
    sent: 'Răspuns trimis',
    updated: 'Răspuns actualizat',
    closed: /Confirmările sunt închise/,
    editReply: 'Modifică răspunsul',
    saveReply: 'Salvează răspunsul',
    replySaved: 'Răspunsul a fost salvat.',
  },
};

for (const lang of ['en', 'ro']) {
  test(`in ${lang}, replies work before the deadline, show read-only after it, and host edits still work`, async ({
    browser,
  }) => {
    const copy = COPY[lang];
    const host = await newHost(browser);
    await host.page.goto(copy.editor);
    await editorTab(host.page, 'rsvp');
    await host.page.check('#restricted');
    await editorTab(host.page, 'text');
    await host.page.fill('#title', 'Daria');
    await editorTab(host.page, 'share');
    await host.page.click('#publish');
    const manage = host.page.locator('#trackerLink');
    await expect(manage).toHaveAttribute('href', /manage\.html#/);
    await host.page.goto(await manage.getAttribute('href'));

    await host.page.click('#tab-guests');
    await host.page.locator('#partyName').fill('Familia Radu', { timeout: 5000 });
    await host.page.locator('#defaultSeats').fill('3');
    await host.page.locator('#partyLang').selectOption(lang);
    await host.page.locator('#addParty button[type="submit"]').click();
    const row = host.page.locator('#partyList li').filter({ hasText: 'Familia Radu' });
    const link = await row.locator('input[readonly]').inputValue();

    await host.page.click('#tab-settings');
    await host.page.locator('#deadlineDate').fill('2099-12-31');
    await host.page.getByRole('button', { name: copy.saveDeadline }).click();
    await expect(host.page.locator('#deadlineStatus')).toHaveText(copy.deadlineSaved);

    const guest = await newBrowser(browser);
    await guest.page.goto(link);
    await expect(guest.page.locator('#personalDeadline')).toBeVisible();
    const form = guest.page.locator('#personalReply');
    await accept(guest.page);
    await form.locator('[name="partySize"]').selectOption('5');
    await form.locator('[name="note"]').fill('Fără nuci');
    await form.locator('button[type="submit"]').click();
    await expect(replyStatus(form)).toHaveText(copy.sent);

    await host.page.locator('#deadlineDate').fill('2020-01-01');
    await host.page.getByRole('button', { name: copy.saveDeadline }).click();
    await expect(host.page.locator('#deadlineStatus')).toHaveText(copy.deadlineSaved);
    await expect(host.page.locator('#deadlineSummary')).toHaveText(copy.closed);

    await guest.page.reload();
    await expect(guest.page.locator('#personalDeadline')).toHaveText(copy.closed);
    await expect(form.locator('[name="partySize"]')).toBeDisabled();
    await expect(form.locator('[name="note"]')).toBeDisabled();
    await expect(form.locator('button[type="submit"]')).toBeHidden();
    await expect(form.locator('button[type="button"]')).toBeHidden();
    await expect(form.locator('[name="partySize"]')).toHaveValue('5');
    await expect(form.locator('[name="note"]')).toHaveValue('Fără nuci');

    await host.page.click('#tab-guests');
    await manageParty(row);
    await row.getByRole('button', { name: copy.editReply }).click();
    const editForm = row.locator('form').filter({ has: host.page.getByRole('button', { name: copy.saveReply }) });
    await editForm.locator('[name="partySize"]').selectOption('4');
    await editForm.locator('[name="note"]').fill('Actualizat telefonic');
    await editForm.getByRole('button', { name: copy.saveReply }).click();
    await expect(host.page.locator('#partyStatus')).toHaveText(copy.replySaved);
    await expect(row).toContainText(/Yes, 4|Da, 4/);
    await expect(row).toContainText('Actualizat telefonic');

    await guest.page.reload();
    await expect(form.locator('[name="partySize"]')).toHaveValue('4');
    await expect(form.locator('[name="note"]')).toHaveValue('Actualizat telefonic');
    await expect(form.locator('[name="partySize"]')).toBeDisabled();

    await host.page.click('#tab-settings');
    await host.page.getByRole('button', { name: copy.clearDeadline }).click();
    await expect(host.page.locator('#deadlineStatus')).toHaveText(copy.deadlineCleared);
    await guest.page.reload();
    await expect(guest.page.locator('#personalDeadline')).toHaveCount(0);
    await expect(form.locator('[name="partySize"]')).toBeEnabled();
    await form.locator('[name="partySize"]').selectOption('3');
    await form.locator('button[type="submit"]').click();
    await expect(replyStatus(form)).toHaveText(copy.updated);

    expect([...host.problems, ...guest.problems]).toEqual([]);
  });
}

test('an open invitation takes its deadline from the editor or the tracker, and closes its reply form after it', async ({
  browser,
}) => {
  const account = await newBrowser(browser);
  const email = await signIn(account.page);
  const host = await newBrowser(browser);
  await signInOnPage(host.page, email);
  await expect(host.page).toHaveURL(/\/$/);
  const { invitation, manage } = await publish(host.page, 'Zoe turns 30', { fields: { deadline: '2099-12-31' } });
  const guest = await newBrowser(browser);
  await openGuest(guest.page, invitation, 'openReply');
  await expect(guest.page.locator('#replyBy')).toContainText('2099');

  await editorTab(host.page, 'text');
  await host.page.fill('#title', 'Zoe turns 31');
  await expect(host.page.locator('#status')).toHaveText('Saved');

  await openTracker(host.page, manage);
  await host.page.click('#tab-settings');
  await expect(host.page.locator('#deadlineDate')).toHaveValue('2099-12-31');
  await host.page.locator('#deadlineDate').fill('2020-01-01');
  await host.page.getByRole('button', { name: COPY.en.saveDeadline }).click();
  await expect(host.page.locator('#deadlineSummary')).toHaveText(COPY.en.closed);
  await guest.page.reload();
  await expect(guest.page.locator('#replyNotice')).toBeVisible();
  await expect(guest.page.locator('#replyNotice')).toHaveText(UI.en.guestCard.deadlinePassed);
  await expect(guest.page.locator('#rsvpForm')).toBeHidden();

  await host.page.click('#tab-invitation');
  await host.page.click('#quickEdit');
  await editorTab(host.page, 'rsvp');
  await expect(host.page.locator('#deadline')).toHaveValue('2020-01-01');
  await editorTab(host.page, 'text');
  await expect(host.page.locator('#title')).toHaveValue('Zoe turns 31');
  expect([...host.problems, ...guest.problems]).toEqual([]);
});
