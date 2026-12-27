import { UI } from '../public/js/i18n.js';
import { readFile } from 'node:fs/promises';
import { startServer } from '../scripts/server.js';
import {
  accept,
  addSubEvent,
  editorTab,
  expect,
  filterParties,
  manageParty,
  newBrowser,
  newHost,
  openGuest,
  openTracker,
  publish,
  replyStatus,
  test,
} from './browser-setup.js';

const retentionTest = (title, run) =>
  test(title, async ({ browser }) => {
    const server = await startServer({ port: 0, memory: true });
    try {
      const options = { baseURL: server.url };
      const host = await newHost(browser, options);
      await run({ host, newGuest: () => newBrowser(browser, options) });
    } finally {
      await server.close();
    }
  });

const COPY = {
  en: {
    editor: '/editor.html?t=birthday',
    title: 'Zoe turns 30',
    notice: 'The host takes replies only through the personal link sent to each guest. This link shows the invitation.',
    emptyGuestList: 'No parties on the guest list yet.',
    noReplies: UI.en.share.guestListNote,
    add: 'Add to guest list',
    csv: 'Download guest-list CSV',
    rename: 'Rename',
    remove: 'Delete party',
    totals: ['2 accepted seats', '1 declined party', '1 party without a reply'],
    csvLines: [
      '\ufeffName,Status,Seats,Attending,Note',
      'Ana,Replied,2,Yes,Fără nuci',
      'Daria,Replied,0,No,',
      'Victor,No reply yet,3,,',
    ],
    dateRequired: 'Add an event date before sharing a guest-list invitation.',
    endedHeading: 'This invitation has ended',
    endedMessage: 'This invitation has ended.',
    switchButton: 'Switch to guest-list mode',
    unattachedHeading: 'Replies without a personal link',
    attach: 'Attach',
    editLinkEnded: 'This link no longer works. Use the personal link the host sent you to view or change your reply.',
  },
  ro: {
    editor: '/ro/editor.html?t=botez-porumbel',
    title: 'Botezul lui Matei',
    notice: 'Gazda primește confirmări doar prin linkul personal trimis fiecărui invitat. Acest link arată invitația.',
    emptyGuestList: 'Încă nu există invitați pe listă.',
    noReplies: UI.ro.share.guestListNote,
    add: 'Adaugă pe lista de invitați',
    csv: 'Descarcă lista de invitați în format CSV',
    rename: 'Redenumește',
    remove: 'Șterge grupul',
    totals: ['2 locuri confirmate', '1 grup a refuzat', '1 grup fără răspuns'],
    csvLines: [
      '\ufeffNume;Stare;Locuri;Participă;Notă',
      'Ana;A răspuns;2;Da;Fără nuci',
      'Daria;A răspuns;0;Nu;',
      'Victor;Fără răspuns;3;;',
    ],
    dateRequired: 'Adaugă data evenimentului înainte de a distribui o invitație cu listă de invitați.',
    endedHeading: 'Această invitație s-a încheiat',
    endedMessage: 'Această invitație s-a încheiat.',
    switchButton: 'Treci la modul listă de invitați',
    unattachedHeading: 'Răspunsuri fără link personal',
    attach: 'Asociază',
    editLinkEnded:
      'Acest link nu mai funcționează. Folosește linkul personal trimis de gazdă pentru a vedea sau modifica răspunsul.',
  },
};

async function publishIn(page, lang, mode) {
  const copy = COPY[lang];
  const links = await publish(page, copy.title, {
    lang,
    template: lang === 'ro' ? 'botez-porumbel' : 'birthday',
    mode: mode === 'guestList' ? mode : undefined,
  });
  await editorTab(page, 'rsvp');
  await expect(page.locator('#restricted')).toBeChecked({ checked: mode === 'guestList' });
  await expect(page.locator('#restricted')).toBeDisabled();
  return links;
}

for (const lang of ['en', 'ro']) {
  const copy = COPY[lang];

  test(`in ${lang}, a guest-list invitation shows no reply form and its tracker shows an empty guest list`, async ({
    browser,
  }) => {
    const host = await newHost(browser);
    const { invitation, manage } = await publishIn(host.page, lang, 'guestList');

    const guest = await newBrowser(browser);
    await openGuest(guest.page, invitation);
    await expect(guest.page.locator('#guest .guestDetails h2')).toHaveText(copy.title);
    await expect(guest.page.locator('#replyNotice')).toHaveText(UI[lang].guestCard.usePersonalLink);
    await expect(guest.page.locator('#rsvpForm')).toBeHidden();

    await openTracker(host.page, manage);
    await expect(host.page.locator('#managePreview canvas')).toHaveAttribute('aria-label', new RegExp(copy.title));
    await expect(host.page.locator('#guestList')).toContainText(copy.emptyGuestList);
    await expect(host.page.locator('#replies')).toBeHidden();
    await host.page.click('#tab-invitation');
    await host.page.click('#quickShare');
    await expect(host.page.locator('#eventLinkNoReplies')).toHaveText(copy.noReplies);
    await expect(host.page.locator('#eventLink')).toHaveAttribute('href', invitation);
    await host.page.keyboard.press('Escape');
    await host.page.click('#tab-settings');
    await expect(host.page.locator('#deleteInvitation')).toBeVisible();
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });

  test(`in ${lang}, an open invitation keeps the reply form and its tracker keeps the replies`, async ({ browser }) => {
    const host = await newHost(browser);
    const { invitation, manage } = await publishIn(host.page, lang, 'open');

    const guest = await newBrowser(browser);
    await openGuest(guest.page, invitation);
    await expect(guest.page.locator('#rsvpForm')).toBeVisible();
    await expect(guest.page.locator('#replyNotice')).toBeHidden();

    await openTracker(host.page, manage);
    await host.page.click('#tab-guests');
    await expect(host.page.locator('#replies')).toBeVisible();
    await expect(host.page.locator('#noReplies')).toBeVisible();
    await expect(host.page.locator('#guestList')).toBeHidden();
    await host.page.click('#tab-invitation');
    await host.page.click('#quickShare');
    await expect(host.page.locator('#eventLink')).toHaveAttribute('href', invitation);
    await expect(host.page.locator('#eventLinkNoReplies')).toHaveCount(0);
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });

  test(`in ${lang}, the tracker pastes, searches, filters and exports the guest list`, async ({ browser }) => {
    const host = await newHost(browser);
    const { page } = host;
    const { manage } = await publishIn(page, lang, 'guestList');
    await page.goto(manage);
    await page.click('#tab-guests');
    await page.locator('#partyName').fill(' Ana \n\nDaria\n Victor ');
    await page.locator('#defaultSeats').fill('3');
    await page.getByRole('button', { name: copy.add }).click();
    const rows = page.locator('#partyList > li');
    await expect(rows).toHaveCount(3);

    for (const name of ['Ana', 'Daria']) {
      const row = rows.filter({ has: page.getByText(name, { exact: true }) });
      const guest = await newBrowser(browser);
      await openGuest(guest.page, await row.locator('input[readonly]').inputValue(), 'personalReply');
      const form = guest.page.locator('#personalReply');
      if (name === 'Ana') {
        await accept(guest.page);
        await form.locator('[name="partySize"]').selectOption('2');
        await form.locator('[name="note"]').fill('Fără nuci');
      } else {
        await form.getByRole('radio').last().check();
      }
      await form.locator('button[type="submit"]').click();
      await expect(replyStatus(form)).toHaveText(/Reply sent|Răspuns trimis/);
    }

    await page.locator('#refreshParties').click();
    await expect(page.locator('#partyTotals li')).toHaveText(copy.totals);
    await page.selectOption('#partySort', 'recent');
    await expect(rows.locator('.party-summary strong')).toHaveText(['Daria', 'Ana', 'Victor']);
    await page.locator('#partySearch').fill('i');
    await expect(rows.filter({ visible: true })).toHaveCount(2);
    await expect(rows.filter({ hasText: 'Daria' })).toBeVisible();
    await expect(rows.filter({ hasText: 'Victor' })).toBeVisible();
    await expect(page.locator('#partyFilter .chip-count')).toHaveText(['2', '0', '1', '1', '1', '0']);
    await filterParties(page, 'declined');
    await expect(rows.filter({ visible: true }).locator('strong')).toHaveText(['Daria']);
    await filterParties(page, 'pending');
    await expect(rows.filter({ visible: true }).locator('strong')).toHaveText(['Victor']);
    await expect(page.locator('#partyTotals li')).toHaveText(copy.totals);
    await page.click('#exports summary');
    const repliesReady = page.waitForEvent('download');
    await page.click('#partyRepliesCsv');
    const replies = await readFile(await (await repliesReady).path(), 'utf8');
    expect(replies).toContain('Fără nuci');
    expect(replies).not.toContain('Victor');
    const downloadReady = page.waitForEvent('download');
    await page.getByRole('button', { name: copy.csv }).click();
    const download = await downloadReady;
    const lines = (await readFile(await download.path(), 'utf8')).split('\r\n');
    expect([lines[0], ...lines.slice(1, -1).sort()]).toEqual(copy.csvLines);

    const victor = rows.filter({ hasText: 'Victor' });
    page.once('dialog', (dialog) => dialog.accept('Violeta'));
    await manageParty(victor);
    await victor.getByRole('button', { name: copy.rename }).click();
    const violeta = rows.filter({ hasText: 'Violeta' });
    await expect(violeta).toBeVisible();
    await filterParties(page, 'declined');
    await manageParty(rows.filter({ hasText: 'Daria' }));
    page.once('dialog', (dialog) => dialog.accept());
    await rows.filter({ hasText: 'Daria' }).getByRole('button', { name: copy.remove }).click();
    await expect(rows).toHaveCount(2);
    expect(host.problems).toEqual([]);
  });

  retentionTest(
    `in ${lang}, guest-list invitations require a date and end on all links`,
    async ({ host, newGuest }) => {
      await host.page.goto(copy.editor);
      await editorTab(host.page, 'rsvp');
      await host.page.check('#restricted');
      await editorTab(host.page, 'text');
      await host.page.fill('#title', copy.title);
      await editorTab(host.page, 'details');
      await host.page.fill('#date', '');
      await editorTab(host.page, 'share');
      await host.page.click('#publish');
      await expect(host.page.locator('#notice')).toHaveText(copy.dateRequired);
      await expect(host.page.locator('#date')).toBeFocused();
      await expect(host.page.locator('#published')).toBeHidden();

      await editorTab(host.page, 'details');
      await host.page.fill('#date', '2020-01-01');
      await editorTab(host.page, 'share');
      await host.page.click('#publish');
      await expect(host.page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
      const invitation = await host.page.locator('#eventLink').getAttribute('href');
      const manage = await host.page.locator('#trackerLink').getAttribute('href');

      await openTracker(host.page, manage);
      await host.page.click('#tab-guests');
      await host.page.locator('#partyName').fill('Familia Radu');
      await host.page.locator('#defaultSeats').fill('2');
      await host.page.getByRole('button', { name: copy.add }).click();
      const row = host.page.locator('#partyList li').filter({ hasText: 'Familia Radu' });
      const personal = await row.locator('input[readonly]').inputValue();

      const response = await host.page.request.get('/api/retention');
      expect(response.status()).toBe(200);

      await host.page.click('#entrySummary');
      await host.page.locator('#partyName').fill('Another party');
      await host.page.locator('#defaultSeats').fill('2');
      await host.page.getByRole('button', { name: copy.add }).click();
      await expect(host.page.locator('#manageHeading')).toHaveText(copy.endedHeading);
      await expect(host.page.locator('#manageStatus')).toHaveText(copy.endedMessage);
      await expect(host.page.locator('#manageContent')).toBeHidden();

      await host.page.reload();
      await expect(host.page.locator('#manageHeading')).toHaveText(copy.endedHeading);
      await expect(host.page.locator('#manageStatus')).toHaveText(copy.endedMessage);
      await expect(host.page.locator('#manageContent')).toBeHidden();

      const guest = await newGuest();
      await guest.page.goto(invitation);
      await expect(guest.page.locator('main h1')).toHaveText(copy.endedHeading);
      await expect(guest.page.getByText(copy.title)).toBeHidden();

      const invited = await newGuest();
      await invited.page.goto(personal);
      await expect(invited.page.locator('main h1')).toHaveText(copy.endedHeading);
      await expect(invited.page.getByText('Familia Radu')).toBeHidden();
      expect([...host.problems, ...guest.problems, ...invited.problems]).toEqual([]);
    },
  );

  test(`in ${lang}, a host switches an open invitation to guest-list mode and attaches an earlier reply`, async ({
    browser,
  }) => {
    const host = await newHost(browser);
    const { invitation, manage } = await publishIn(host.page, lang, 'open');

    const guest = await newBrowser(browser);
    await openGuest(guest.page, invitation);
    await guest.page.fill('#guestName', 'Sam');
    await guest.page.check('input[name="attending"][value="yes"]');
    await guest.page.selectOption('#partySize', '2');
    await guest.page.fill('#guestNote', 'Fără nuci');
    await guest.page.click('#sendReply');
    await expect(guest.page.locator('#replyLink')).toHaveValue(/#r=[\w-]+\.[\w-]+$/);
    const editLink = await guest.page.locator('#replyLink').inputValue();

    await openTracker(host.page, manage);
    await host.page.click('#tab-guests');
    await expect(host.page.locator('#responseList')).toContainText('Sam');
    await host.page.click('#tab-settings');
    host.page.once('dialog', (dialog) => dialog.accept());
    await host.page.getByRole('button', { name: copy.switchButton }).click();

    await host.page.click('#tab-guests');
    await expect(host.page.locator('#guestList')).toBeVisible();
    await expect(host.page.locator('#replies')).toBeHidden();
    await host.page.click('#tab-invitation');
    await host.page.click('#quickShare');
    await expect(host.page.locator('#eventLink')).toHaveAttribute('href', invitation);
    await expect(host.page.locator('#eventLinkNoReplies')).toHaveText(copy.noReplies);
    await host.page.keyboard.press('Escape');
    await host.page.click('#tab-guests');
    await expect(host.page.locator('#partyTotals li').first()).toHaveText(copy.totals[0]);
    await expect(host.page.locator('#h-unattached-replies')).toHaveText(copy.unattachedHeading);
    await expect(host.page.locator('#unattachedList')).toContainText('Sam');
    await expect(host.page.locator('#unattachedList')).toContainText('Fără nuci');

    const otherGuest = await newBrowser(browser);
    await openGuest(otherGuest.page, invitation);
    await expect(otherGuest.page.locator('#replyNotice')).toHaveText(UI[lang].guestCard.usePersonalLink);
    await expect(otherGuest.page.locator('#rsvpForm')).toBeHidden();

    await host.page.fill('#partyName', 'Familia Sam');
    await host.page.fill('#defaultSeats', '1');
    await host.page.getByRole('button', { name: copy.add }).click();
    const partyRow = host.page.locator('#partyList li').filter({ hasText: 'Familia Sam' });
    await expect(partyRow).toBeVisible();
    await expect(host.page.locator('#partyCounts')).toContainText(UI[lang].guestList.coming(0));

    const unattachedRow = host.page.locator('#unattachedList li').filter({ hasText: 'Sam' });
    await unattachedRow.getByRole('button', { name: copy.attach }).click();
    await expect(host.page.locator('#unattachedReplies')).toBeHidden();
    await expect(host.page.locator('#partyTotals li').first()).toHaveText(copy.totals[0]);
    await expect(host.page.locator('#partyCounts')).toContainText(UI[lang].guestList.coming(1));
    await expect(partyRow).toContainText(/Yes, 2|Da, 2/);
    await manageParty(partyRow);
    await expect(partyRow.getByText('Fără nuci', { exact: true })).toBeVisible();

    const personalLink = await partyRow.locator('input[readonly]').inputValue();
    await guest.page.goto(personalLink);
    await expect(guest.page.locator('#personalReply [name="partySize"]')).toHaveValue('2');
    await expect(guest.page.locator('#personalReply [name="note"]')).toHaveValue('Fără nuci');

    await otherGuest.page.goto(editLink);
    await expect(otherGuest.page.locator('#replyNotice')).toHaveText(copy.editLinkEnded);
    await expect(otherGuest.page.locator('#rsvpForm')).toBeHidden();
    expect([...host.problems, ...guest.problems, ...otherGuest.problems]).toEqual([]);
  });
}

test('the tracker fills a list with 300 maximum-length names and refuses the 301st', async ({ browser }) => {
  const { page } = await newHost(browser);
  const { manage } = await publishIn(page, 'en', 'guestList');
  await page.goto(manage);
  await page.click('#tab-guests');
  const names = Array.from({ length: 300 }, (_, i) => String(i).padStart(3, '0') + '🎉'.repeat(77));
  await page.locator('#partyName').fill(names.join('\n'));
  await page.getByRole('button', { name: COPY.en.add }).click();
  await expect(page.locator('#partyList > li')).toHaveCount(300);
  await page.click('#entrySummary');
  await page.locator('#partyName').fill('One more');
  await page.getByRole('button', { name: COPY.en.add }).click();
  await expect(page.locator('#partyStatus')).toHaveText('The guest list can have up to 300 parties.');
});

const firstPaintAfter = (page, edits) =>
  page.evaluate(async (edits) => {
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const search = document.getElementById('partySearch');
    search.focus();
    for (const [index, text] of edits.entries()) {
      if (index) await nextFrame();
      search.value = text;
      search.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await nextFrame();
    const shown = [...document.querySelectorAll('#partyList > li')].filter((row) => row.checkVisibility());
    const inspect = (row) => {
      const readable =
        row.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        getComputedStyle(row).opacity === '1' &&
        getComputedStyle(row).transform === 'none';
      const summary = row.querySelector('.party-more > summary');
      summary.scrollIntoView({ block: 'center', behavior: 'instant' });
      const { left, top, width, height } = summary.getBoundingClientRect();
      const actionable = summary.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      return { name: row.querySelector('strong').textContent, readable, actionable };
    };
    return {
      count: document.getElementById('matched').textContent,
      rows: shown.length,
      ends: shown.length ? [shown[0], shown[shown.length - 1]].map(inspect) : [],
      searchFocused: document.activeElement === search,
    };
  }, edits);

const painted = (count, ...names) => ({
  count: UI.en.guestList.matching(count),
  rows: count,
  ends: names.map((name) => ({ name, readable: true, actionable: true })),
  searchFocused: true,
});

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`with ${reducedMotion} motion, all 300 parties are usable at the first paint after a search clears`, async ({
    browser,
  }) => {
    const { page, problems } = await newHost(browser, { reducedMotion });
    await page.goto('/editor.html?t=wedding');
    for (const name of ['Civil', 'Church']) {
      await addSubEvent(page, { name, date: '2099-06-12', time: '11:00', venue: 'City Hall' });
    }
    await editorTab(page, 'rsvp');
    await page.check('#restricted');
    await editorTab(page, 'share');
    await page.click('#publish');
    await expect(page.locator('#trackerLink')).toHaveAttribute('href', /manage\.html#/);
    await openTracker(page, await page.locator('#trackerLink').getAttribute('href'));
    await page.click('#tab-guests');
    const names = Array.from({ length: 300 }, (_, i) => `Party ${String(i + 1).padStart(3, '0')}`);
    await page.locator('#partyName').fill(names.join('\n'));
    await page.getByRole('button', { name: COPY.en.add }).click();
    await expect(page.locator('#partyList > li')).toHaveCount(300);

    expect(await firstPaintAfter(page, ['zz'])).toEqual(painted(0));
    await expect(page.locator('#noMatchingParties')).toBeVisible();
    expect(await firstPaintAfter(page, [''])).toEqual(painted(300, 'Party 001', 'Party 300'));
    expect(await firstPaintAfter(page, ['2', '29', 'zz', '', '29'])).toEqual(painted(13, 'Party 029', 'Party 299'));
    expect(await firstPaintAfter(page, ['zz', '2', ''])).toEqual(painted(300, 'Party 001', 'Party 300'));

    await page.fill('#partySearch', 'Party 300');
    await page.click('#bulkActions summary');
    const copy = UI.en.subEventReplies;
    const bulk = page.getByRole('group', { name: copy.bulkInvitedTo });
    await bulk.getByLabel('Church').uncheck();
    await bulk.getByRole('button', { name: copy.bulkSave }).click();
    await expect(page.locator('#partyStatus')).toHaveText(copy.bulkSaved(1));
    await expect(page.locator('#manageStatus')).toBeEmpty();
    await page.locator('#partySubEvent').selectOption({ label: 'Church' });
    await filterParties(page, 'pending');
    expect(await firstPaintAfter(page, ['zz'])).toEqual(painted(0));
    expect(await firstPaintAfter(page, [''])).toEqual(painted(299, 'Party 001', 'Party 299'));
    await expect(page.locator('#partyFilter input:checked')).toHaveValue('pending');
    await expect(page.locator('#partySubEvent option:checked')).toHaveText('Church');
    await filterParties(page, 'declined');
    expect(await firstPaintAfter(page, ['zz', ''])).toEqual(painted(0));
    expect(problems).toEqual([]);
  });
}

test('a lost batch response retries the same names, default seats and language', async ({ browser }) => {
  const { page } = await newHost(browser);
  const { manage } = await publishIn(page, 'en', 'guestList');
  await page.goto(manage);
  await page.click('#tab-guests');
  await page.route(
    '**/api/events/*/parties',
    async (route) => {
      await route.fetch();
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Lost."}' });
    },
    { times: 1 },
  );
  const names = Array.from({ length: 30 }, (_, i) => String(i).padStart(3, '0') + '🎉'.repeat(77));
  await page.locator('#partyName').fill(names.join('\n'));
  await page.locator('#defaultSeats').fill('3');
  const language = page.locator('#partyLang');
  await language.selectOption('ro');
  const add = page.getByRole('button', { name: COPY.en.add });
  await add.click();
  await expect(page.locator('#partyStatus')).toContainText('Lost.');
  await expect(page.locator('#partyName')).not.toBeEditable();
  await expect(page.locator('#defaultSeats')).not.toBeEditable();
  await expect(language).toBeDisabled();
  await add.click();
  const rows = page.locator('#partyList > li');
  await expect(rows).toHaveCount(30);
  await expect(rows.filter({ hasText: 'Default seats: 3' })).toHaveCount(30);
  await expect(rows.filter({ hasText: 'Romanian' })).toHaveCount(30);
  await page.click('#entrySummary');
  await expect(page.locator('#partyName')).toBeEditable();
  await expect(language).toBeEnabled();
  await expect(language).toHaveValue('en');
});

test('concurrent tracker writes across sections serialize through one coordinator lock', async ({ browser }) => {
  const { page, problems } = await newHost(browser);
  const { manage } = await publishIn(page, 'en', 'guestList');
  await page.goto(manage);
  await page.click('#tab-guests');
  let releaseParty;
  const partyReleased = new Promise((resolve) => {
    releaseParty = resolve;
  });
  let seatingRequests = 0;
  await page.route('**/api/events/*/parties', async (route) => {
    if (route.request().method() === 'POST') {
      await partyReleased;
    }
    await route.continue();
  });
  await page.route('**/api/events/*/seating', async (route) => {
    seatingRequests += 1;
    await route.continue();
  });
  await page.locator('#partyName').fill('Familia Radu');
  await page.getByRole('button', { name: COPY.en.add }).click();

  await page.click('#tab-seating');
  await page.locator('#publishSeating').click();
  expect(seatingRequests).toBe(0);
  releaseParty();
  await expect(page.locator('#partyList > li')).toHaveCount(1);

  await page.locator('#publishSeating').click();
  await expect(page.locator('#seatingSummary')).toHaveText('Guests see their table on their personal link.');
  expect(seatingRequests).toBe(1);
  expect(problems).toEqual([]);
});
