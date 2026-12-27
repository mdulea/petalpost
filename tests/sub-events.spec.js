import { UI } from '../public/js/i18n.js';
import { MAX_SUB_EVENTS } from '../public/js/invite.js';
import { displayDate } from '../public/js/templates.js';
import {
  GUEST_HEADINGS,
  accept,
  addButton,
  addItem,
  editorTab,
  expect,
  expectGuestHeadings,
  newBrowser,
  newHost,
  test,
} from './browser-setup.js';

const LANGS = [
  {
    lang: 'en',
    editor: 'editor.html?t=wedding',
  },
  {
    lang: 'ro',
    editor: 'ro/editor.html?t=cununie-verighete',
  },
];

async function addSubEvent(page, { name, date, time, venue }) {
  await addItem(page, 'subEvents');
  const item = page.locator('#subEvents .sub').last();
  await expect(item.locator('[data-key$=".name"]')).toBeFocused();
  await item.locator('[data-key$=".name"]').fill(name);
  await item.locator('[data-key$=".date"]').fill(date);
  await item.locator('[data-key$=".time"]').fill(time);
  await item.locator('[data-key$=".venue"]').fill(venue);
}

const subEventNames = (page) =>
  page.locator('#subEvents [data-key$=".name"]').evaluateAll((els) => els.map((el) => el.value));

async function calendarEntries(page) {
  await page.click('.calendar summary');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.calendar [data-act="calendar"]')]);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const ics = Buffer.concat(chunks).toString('utf8').replace(/\r\n /g, '');
  return ics
    .split('BEGIN:VEVENT')
    .slice(1)
    .map((e) => e.split('\r\n').filter((l) => /^(SUMMARY|DTSTART):/.test(l)));
}

const civil = { name: 'Civil', date: '2027-06-12', time: '11:00', venue: 'City Hall' };
const church = { name: 'Church', date: '2027-06-12', time: '14:00', venue: 'St. Mary' };
const dinner = { name: 'Dinner', date: '2027-06-13', time: '19:30', venue: 'Lake House' };

for (const { lang, editor } of LANGS) {
  const { replyHeading, thanks, pass, wish } = GUEST_HEADINGS[lang];
  test(`in ${lang}, a host adds, changes, reorders and removes sub-events, and guests see each one and get one calendar entry for each`, async ({
    browser,
  }) => {
    const host = await newHost(browser);
    const { page } = host;
    await page.goto(editor);
    await page.fill('#title', 'Ana & Mihai');
    await addSubEvent(page, { ...civil, name: 'Party' });
    await addSubEvent(page, church);
    await addSubEvent(page, dinner);
    await page.locator('#sub0-name').fill(civil.name);
    await page.locator('[data-act="move"][data-value="2:-1"]').click();
    await expect(page.locator('[data-act="move"][data-value="1:-1"]')).toBeFocused();
    expect(await subEventNames(page)).toEqual(['Civil', 'Dinner', 'Church']);
    await page.locator('[data-act="remove"][data-value="subEvents.1"]').click();
    await expect(page.locator('#sub1-name')).toBeFocused();
    expect(await subEventNames(page)).toEqual(['Civil', 'Church']);

    const key = lang === 'ro' ? 'petalpost:ro:draft' : 'petalpost:draft';
    await expect
      .poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k))?.d?.subEvents?.map((s) => s.name), key))
      .toEqual(['Civil', 'Church']);
    await page.reload();
    await editorTab(page, 'details');
    expect(await subEventNames(page)).toEqual(['Civil', 'Church']);
    await expect(page.locator('#sub1-venue')).toHaveValue(church.venue);

    await editorTab(page, 'share');
    await page.click('#publish');
    await expect(page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
    const guest = await newBrowser(browser);
    await guest.page.goto(await page.locator('#eventLink').getAttribute('href'));
    const names = guest.page.locator('.guestDetails > h2');
    await expect(names).toHaveText(['Civil', 'Church']);
    for (const [i, part] of [civil, church].entries()) {
      await expect(names.nth(i).locator('+ p')).toHaveText(`${displayDate(part, lang)} · ${part.venue}`);
    }
    await expectGuestHeadings(guest.page, 'Ana & Mihai', ['Civil', 'Church', replyHeading, wish]);
    expect(await calendarEntries(guest.page)).toEqual([
      ['DTSTART:20270612T110000', 'SUMMARY:Ana & Mihai: Civil'],
      ['DTSTART:20270612T140000', 'SUMMARY:Ana & Mihai: Church'],
    ]);
    await guest.page.fill('#guestName', 'Sam');
    for (const { name } of [civil, church]) {
      const answer = guest.page.locator('#rsvpForm').getByRole('group', { name });
      await answer.getByLabel(UI[lang].subEventReplies.yes, { exact: true }).check();
    }
    await guest.page.click('#sendReply');
    await expect(guest.page.locator('#replySaved')).toBeFocused();
    await expectGuestHeadings(guest.page, 'Ana & Mihai', ['Civil', 'Church', thanks, pass, wish]);
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });

  test(`in ${lang}, an invitation without sub-events shows no schedule, has one calendar entry and takes a reply`, async ({
    browser,
  }) => {
    const host = await newHost(browser);
    const { page } = host;
    await page.goto(editor);
    await page.fill('#title', 'Ana & Mihai');
    await editorTab(page, 'details');
    await page.fill('#date', '2027-06-12');
    await page.fill('#time', '16:00');
    await expect(page.locator('#subEvents .sub')).toHaveCount(0);
    await editorTab(page, 'share');
    await page.click('#publish');
    await expect(page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
    const guest = await newBrowser(browser);
    await guest.page.goto(await page.locator('#eventLink').getAttribute('href'));
    await expect(guest.page.locator('#rsvpForm')).toBeVisible();
    await expect(guest.page.locator('.guestDetails > h2')).toHaveCount(0);
    await expectGuestHeadings(guest.page, 'Ana & Mihai', [replyHeading, wish]);
    expect(await calendarEntries(guest.page)).toEqual([['DTSTART:20270612T160000', 'SUMMARY:Ana & Mihai']]);
    await guest.page.fill('#guestName', 'Sam');
    await accept(guest.page);
    await guest.page.click('#sendReply');
    await expect(guest.page.locator('#replySaved .outcome')).toHaveText(UI[lang].personal.thanks);
    await expect(guest.page.locator('#replySaved')).toBeFocused();
    await expectGuestHeadings(guest.page, 'Ana & Mihai', [thanks, pass, wish]);
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });
}

test(`the add button stops at ${MAX_SUB_EVENTS} sub-events`, async ({ page }) => {
  await page.goto('editor.html?t=wedding');
  for (let i = 0; i < MAX_SUB_EVENTS; i += 1) await addItem(page, 'subEvents');
  await expect(page.locator('#subEvents .sub')).toHaveCount(MAX_SUB_EVENTS);
  await expect(addButton(page, 'subEvents')).toBeHidden();
});
