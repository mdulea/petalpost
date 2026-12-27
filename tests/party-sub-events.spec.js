import { UI } from '../public/js/i18n.js';
import {
  GUEST_HEADINGS,
  addSubEvent,
  editorTab,
  expect,
  expectGuestHeadings,
  manageParty,
  newBrowser,
  newHost,
  replyStatus,
  test,
} from './browser-setup.js';

const LANGS = [
  {
    lang: 'en',
    editor: 'editor.html?t=wedding',
    greeting: 'Hello, Familia Radu!',
  },
  {
    lang: 'ro',
    editor: 'ro/editor.html?t=cununie-verighete',
    greeting: 'Bună, Familia Radu!',
  },
];

const civil = { name: 'Civil', date: '2027-06-12', time: '11:00', venue: 'City Hall' };
const church = { name: 'Church', date: '2027-06-12', time: '14:00', venue: 'St. Mary' };

for (const { lang, editor, greeting } of LANGS) {
  const { replyHeading, thanks, pass, wish } = GUEST_HEADINGS[lang];
  const copy = UI[lang].subEventReplies;
  const words = UI[lang].guestList;
  const totals = (name, counts) => copy.totals({ name, yes: 0, no: 0, attending: 0, unanswered: 0, ...counts });

  test(`in ${lang}, the host invites parties to some sub-events and their links show only those`, async ({
    browser,
  }) => {
    const host = await newHost(browser);
    await host.page.goto(editor);
    await host.page.fill('#title', 'Ana & Mihai');
    await addSubEvent(host.page, civil);
    await addSubEvent(host.page, church);
    await editorTab(host.page, 'rsvp');
    await host.page.check('#restricted');
    await editorTab(host.page, 'share');
    await host.page.click('#publish');
    await expect(host.page.locator('#trackerLink')).toHaveAttribute('href', /manage\.html#/);
    await host.page.goto(await host.page.locator('#trackerLink').getAttribute('href'));
    await host.page.click('#tab-guests');
    await host.page.locator('#partyName').fill('Familia Radu\nIon Pop');
    await host.page.locator('#partyLang').selectOption(lang);
    await host.page.locator('#addParty button[type="submit"]').click();
    const radu = host.page.locator('#partyList > li').filter({ hasText: 'Familia Radu' });
    const ion = host.page.locator('#partyList > li').filter({ hasText: 'Ion Pop' });
    await expect(ion).toBeVisible();
    const partyTotals = host.page.locator('#partyTotals .total-line');
    await expect(partyTotals).toHaveText([totals('Civil', { pending: 2 }), totals('Church', { pending: 2 })]);

    await manageParty(radu);
    const raduChoice = radu.getByRole('group', { name: `${copy.invitedTo} · Familia Radu` });
    await raduChoice.getByLabel('Church').uncheck();
    await raduChoice.getByRole('button', { name: copy.saveInvited }).click();
    await expect(host.page.locator('#partyStatus')).toHaveText(copy.invitedSaved);
    await expect(raduChoice.getByLabel('Church')).not.toBeChecked();
    await expect(raduChoice.getByLabel('Civil')).toBeChecked();

    await host.page.fill('#partySearch', 'ion');
    await host.page.click('#bulkActions summary');
    await expect(host.page.locator('#matched')).toHaveText(/1 matching party|Un grup găsit/);
    const bulk = host.page.getByRole('group', { name: copy.bulkInvitedTo });
    await bulk.getByLabel('Civil').uncheck();
    await bulk.getByRole('button', { name: copy.bulkSave }).click();
    await expect(host.page.locator('#partyStatus')).toHaveText(copy.bulkSaved(1));
    await host.page.fill('#partySearch', '');
    await host.page.locator('#partySearch').dispatchEvent('input');
    await manageParty(ion);
    const ionChoice = ion.getByRole('group', { name: `${copy.invitedTo} · Ion Pop` });
    await expect(ionChoice.getByLabel('Civil')).not.toBeChecked();
    await expect(raduChoice.getByLabel('Church')).not.toBeChecked();
    await expect(partyTotals).toHaveText([totals('Civil', { pending: 1 }), totals('Church', { pending: 1 })]);
    await expect(radu.locator('.party-chips li')).toHaveText(['Civil']);
    await host.page.locator('#partySubEvent').selectOption({ label: 'Church' });
    await expect(host.page.locator('#partyList > li').filter({ visible: true }).locator('strong')).toHaveText([
      'Ion Pop',
    ]);
    await host.page.locator('#partySubEvent').selectOption('all');

    const personal = await radu.locator('input[readonly]').first().inputValue();
    const [previewPage] = await Promise.all([
      host.page.context().waitForEvent('page'),
      radu.getByRole('link', { name: words.preview }).click(),
    ]);
    await expect(previewPage.locator('.guestDetails > h2')).toHaveText(['Civil']);
    const preview = previewPage.url();
    await previewPage.close();
    const guest = await newBrowser(browser);
    await guest.page.goto(personal);
    const form = guest.page.locator('#personalReply');
    await expect(form.getByRole('group', { name: 'Church' })).toHaveCount(0);
    await expect(guest.page.locator('.guestDetails > h2')).toHaveText(['Civil']);
    await expectGuestHeadings(guest.page, 'Ana & Mihai', ['Civil', greeting, replyHeading, wish]);
    const answer = form.getByRole('group', { name: 'Civil' });
    await answer.getByLabel(copy.yes, { exact: true }).check();
    await answer.getByLabel(copy.people).selectOption('2');
    await form.locator('button[type="submit"]').click();
    await expect(replyStatus(form)).toHaveText(UI[lang].guest.replySent);
    await expect(guest.page.locator('#personalDone')).toBeFocused();
    await expectGuestHeadings(guest.page, 'Ana & Mihai', ['Civil', greeting, thanks, pass, wish]);

    const viewer = await newBrowser(browser);
    await viewer.page.goto(preview);
    await expect(viewer.page.locator('.guestDetails > h2')).toHaveText(['Civil']);
    await expectGuestHeadings(viewer.page, 'Ana & Mihai', ['Civil', greeting, wish]);

    await host.page.locator('#refreshParties').click();
    await expect(radu.locator('.sub-event-replies li')).toHaveText([
      copy.line('Civil', copy.answer({ attending: true, partySize: 2 })),
    ]);
    await expect(partyTotals).toHaveText([totals('Civil', { yes: 1, attending: 2 }), totals('Church', { pending: 1 })]);
    expect([...host.problems, ...guest.problems, ...viewer.problems]).toEqual([]);
  });
}
