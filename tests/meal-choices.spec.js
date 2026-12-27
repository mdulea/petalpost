import { UI } from '../public/js/i18n.js';
import {
  accept,
  addButton,
  addItem,
  editorTab,
  expect,
  manageParty,
  newBrowser,
  newHost,
  replyStatus,
  test,
} from './browser-setup.js';

const LANGS = [
  { lang: 'en', editor: 'editor.html?t=wedding' },
  { lang: 'ro', editor: 'ro/editor.html?t=cununie-verighete' },
];

async function addMenu(page, names) {
  for (const name of names) {
    await addItem(page, 'menu');
    await page.locator('#menu input').last().fill(name);
  }
}

async function fillMeals(form, counts, copy) {
  const fieldset = form.getByRole('group', { name: copy.legend });
  for (const [name, count] of Object.entries(counts))
    await fieldset.getByRole('combobox', { name }).selectOption(String(count));
}

async function csvText(page, selector) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

for (const { lang, editor } of LANGS) {
  const copy = UI[lang].menu;
  const counts = (pairs) => copy.counts(pairs.map(([name, count]) => copy.count({ name, count })).join(', '));

  test(`in ${lang}, an open-mode guest gives meal counts and the management page shows the counts and totals`, async ({
    browser,
  }) => {
    const host = await newHost(browser);
    await host.page.goto(editor);
    await host.page.fill('#title', 'Ana & Mihai');
    await addMenu(host.page, ['Standard', 'Vegetarian']);
    await editorTab(host.page, 'share');
    await host.page.click('#publish');
    await expect(host.page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
    const invitation = await host.page.locator('#eventLink').getAttribute('href');
    const manage = await host.page.locator('#trackerLink').getAttribute('href');

    const guest = await newBrowser(browser);
    await guest.page.goto(invitation);
    const form = guest.page.locator('#rsvpForm');
    await guest.page.fill('#guestName', 'Sam');
    await accept(guest.page);

    const menuAnswer = form.getByRole('group', { name: copy.legend });
    await guest.page.click('#sendReply');
    await expect(menuAnswer.getByRole('radio', { name: 'Standard' })).toBeFocused();
    await expect(menuAnswer).toHaveAccessibleDescription(`${copy.hintOne} ${copy.errorOne}`);
    await expect(menuAnswer).toHaveAttribute('aria-invalid', 'true');
    await form.getByRole('radio', { name: 'Vegetarian' }).check();
    await guest.page.selectOption('#partySize', '3');
    await expect(form.getByRole('combobox', { name: 'Vegetarian' })).toHaveValue('1');
    await fillMeals(form, { Standard: 1, Vegetarian: 1 }, copy);
    await expect(form.locator('.meals-assigned')).toHaveText(copy.assigned(2, 3));
    await guest.page.click('#sendReply');
    await expect(guest.page.locator('#mealsError')).toHaveText(copy.error);
    await expect(form.getByRole('combobox', { name: 'Standard' })).toBeFocused();
    await expect(menuAnswer).toHaveAccessibleDescription(`${copy.hint} ${copy.error}`);
    await expect(menuAnswer).toHaveAttribute('aria-invalid', 'true');
    await fillMeals(form, { Standard: 2 }, copy);
    await guest.page.click('#sendReply');
    await expect(guest.page.locator('#replySaved .outcome')).toHaveText(UI[lang].personal.thanks);
    await guest.page.click('#changeReply');
    await expect(menuAnswer).toHaveAccessibleDescription(copy.hint);
    await expect(menuAnswer).not.toHaveAttribute('aria-invalid');
    await guest.page.reload();
    await expect(guest.page.locator('#replySaved .outcome')).toHaveText(UI[lang].guest.savedHeading);
    await expect(form.locator('#meals-0')).toHaveValue('2');
    await expect(form.locator('#meals-1')).toHaveValue('1');

    await host.page.goto(manage);
    await host.page.click('#tab-guests');
    await expect(host.page.locator('#responseList > li')).toContainText(
      counts([
        ['Standard', 2],
        ['Vegetarian', 1],
      ]),
    );
    await expect(host.page.locator('#totals .meal-total')).toHaveText([
      copy.totals({ name: 'Standard', count: 2 }),
      copy.totals({ name: 'Vegetarian', count: 1 }),
    ]);
    const header = (await csvText(host.page, '#downloadCsv')).split('\r\n')[0];
    expect(header).toContain(UI[lang].csv.separator + copy.csvCount('Vegetarian') + UI[lang].csv.separator);
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });

  test(`in ${lang}, a guest-list party gives meal counts and the host changes them with the seats`, async ({
    browser,
  }) => {
    const host = await newHost(browser);
    await host.page.goto(editor);
    await addMenu(host.page, ['Standard', 'Child']);
    await editorTab(host.page, 'rsvp');
    await host.page.check('#restricted');
    await editorTab(host.page, 'share');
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
    await accept(guest.page);
    await form.locator('#personalSeats').selectOption('3');
    await fillMeals(form, { Standard: 2, Child: 1 }, copy);
    await form.locator('button[type="submit"]').click();
    await expect(replyStatus(form)).toHaveText(UI[lang].guest.replySent);

    await host.page.locator('#refreshParties').click();
    await expect(row).toContainText(
      counts([
        ['Standard', 2],
        ['Child', 1],
      ]),
    );
    const seatInput = host.page.getByRole('spinbutton', { name: `${UI[lang].guestList.seatsLabel} · Familia Radu` });
    await manageParty(row);
    await seatInput.fill('4');
    await fillMeals(row.locator('form').filter({ has: seatInput }), { Child: 2 }, copy);
    await row.getByRole('button', { name: UI[lang].guestList.saveSeats }).click();
    await expect(host.page.locator('#partyStatus')).toHaveText(UI[lang].guestList.seatsSaved);
    await expect(row).toContainText(
      counts([
        ['Standard', 2],
        ['Child', 2],
      ]),
    );
    await expect(host.page.locator('#partyTotals .meal-total')).toHaveText([
      copy.totals({ name: 'Standard', count: 2 }),
      copy.totals({ name: 'Child', count: 2 }),
    ]);
    await host.page.click('#exports summary');
    const header = (await csvText(host.page, '#downloadGuestList')).split('\r\n')[0];
    expect(header).toContain(copy.csvCount('Child'));
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });
}

test('the editor stops at 6 menu options, and an invitation without them shows no meal counts', async ({ browser }) => {
  const host = await newHost(browser);
  await host.page.goto('editor.html?t=wedding');
  await addMenu(host.page, ['A', 'B', 'C', 'D', 'E', 'F']);
  await expect(addButton(host.page, 'menu')).toBeHidden();
  for (let i = 0; i < 6; i++) await host.page.locator('#menu [data-act="remove"]').first().click();
  await expect(host.page.locator('#menu .sub')).toHaveCount(0);
  await expect(addButton(host.page, 'menu')).toBeFocused();
  await editorTab(host.page, 'share');
  await host.page.click('#publish');
  await expect(host.page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
  const guest = await newBrowser(browser);
  await guest.page.goto(await host.page.locator('#eventLink').getAttribute('href'));
  await guest.page.fill('#guestName', 'Sam');
  await accept(guest.page);
  await expect(guest.page.locator('.meal-counts')).toHaveCount(0);
  await guest.page.click('#sendReply');
  await expect(guest.page.locator('#replySaved .outcome')).toHaveText(UI.en.personal.thanks);
  expect([...host.problems, ...guest.problems]).toEqual([]);
});
