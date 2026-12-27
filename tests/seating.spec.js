import { readCredential, viewLink, viewLinkSecret } from '../public/js/rsvp.js';
import { accept, editorTab, expect, newBrowser, newHost, publish, replyStatus, test } from './browser-setup.js';

const tableRows = (plan) => plan.getByRole('listitem').filter({ has: plan.page().getByRole('heading') });

const COPY = {
  en: {
    editor: '/editor.html?t=birthday',
    heading: 'Seating plan',
    addTable: 'Add table',
    tableName: 'Table name or number',
    capacity: 'Capacity',
    addParty: 'Add to guest list',
    picker: 'Table',
    edit: 'Edit table',
    seatHere: 'Seat parties here',
    seatChosen: 'Seat the chosen parties',
    save: 'Save table',
    remove: 'Remove table',
    over: 'Over capacity by 1',
    seats: '3 filled, 2 free',
    publish: 'Publish seating plan',
    unpublish: 'Unpublish seating plan',
    published: 'Guests see their table on their personal link.',
    unpublished: 'Guests do not see their table yet.',
    guestTable: 'Your table',
    invalidName: 'Enter a table name or number of 1 to 80 characters.',
    invalidCapacity: 'Enter a whole number of seats, at least 1.',
  },
  ro: {
    editor: '/ro/editor.html?t=botez-porumbel',
    heading: 'Planul meselor',
    addTable: 'Adaugă o masă',
    tableName: 'Numele sau numărul mesei',
    capacity: 'Număr de locuri',
    addParty: 'Adaugă pe lista de invitați',
    picker: 'Masa',
    edit: 'Modifică masa',
    seatHere: 'Așază grupuri aici',
    seatChosen: 'Așază grupurile alese',
    save: 'Salvează masa',
    remove: 'Elimină masa',
    over: 'Peste capacitate cu 1 loc',
    seats: '3 locuri ocupate, 2 libere',
    publish: 'Publică planul meselor',
    unpublish: 'Retrage planul meselor',
    published: 'Invitații își văd masa pe linkul personal.',
    unpublished: 'Invitații nu își văd încă masa.',
    guestTable: 'Masa ta',
    invalidName: 'Introdu un nume sau un număr de masă de 1 până la 80 de caractere.',
    invalidCapacity: 'Introdu un număr întreg de locuri, cel puțin 1.',
  },
};

for (const lang of ['en', 'ro']) {
  const words = COPY[lang];

  test(`in ${lang}, the host seats a party and edits and removes its table`, async ({ browser }) => {
    const touch = lang === 'ro';
    const { page, problems } = await newHost(
      browser,
      touch ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : {},
    );
    await page.goto(words.editor);
    await editorTab(page, 'rsvp');
    await page.check('#restricted');
    await editorTab(page, 'text');
    await page.fill('#title', 'Daria');
    await editorTab(page, 'share');
    await page.click('#publish');
    const manage = page.locator('#trackerLink');
    await expect(manage).toHaveAttribute('href', /manage\.html#/);
    await page.goto(await manage.getAttribute('href'));
    await page.click('#tab-seating');
    const plan = page.getByRole('region', { name: words.heading });
    const addTable = plan.getByRole('form', { name: words.addTable });
    await addTable.getByLabel(words.tableName).fill('7');
    await addTable.getByLabel(words.capacity).fill('2');
    await addTable.getByRole('button', { name: words.addTable }).click();
    const table = tableRows(plan);
    await expect(table.getByLabel(words.tableName)).toHaveValue('7');
    await page.click('#tab-guests');
    await page.locator('#partyName').fill('Familia Radu');
    await page.locator('#defaultSeats').fill('3');
    await page.getByRole('button', { name: words.addParty }).click();
    const link = page.locator('#partyList input[readonly]');
    await expect(link).toHaveValue(/#p=/);
    const guest = await newBrowser(browser);
    await guest.page.goto(await link.inputValue());
    const reply = guest.page.locator('#personalReply');
    await accept(guest.page);
    await expect(reply.locator('[name="partySize"]')).toHaveValue('3');
    await reply.locator('button[type="submit"]').click();
    await expect(replyStatus(reply)).toHaveText(/Reply sent|Răspuns trimis/);
    await page.click('#tab-seating');
    const picker = page.getByRole('combobox', { name: new RegExp(words.picker) });
    if (touch) {
      await picker.tap();
      await picker.selectOption({ label: '7' });
    } else {
      await picker.focus();
      await page.keyboard.press('ArrowDown');
    }
    await expect(table).toContainText(words.over);
    await page.reload();
    await expect(picker.locator('option:checked')).toHaveText('7');
    await table.getByText(words.edit).click();
    await table.getByLabel(words.tableName).fill('8');
    await table.getByLabel(words.capacity).fill('5');
    await table.getByRole('button', { name: words.save }).click();
    await expect(table).toContainText(words.seats);
    await expect(picker.locator('option:checked')).toHaveText('8');
    page.once('dialog', (dialog) => dialog.accept());
    await table.getByRole('button', { name: words.remove }).click();
    await expect(table).toHaveCount(0);

    await expect(picker).toHaveCount(0);
    expect([...problems, ...guest.problems]).toEqual([]);
  });
}

async function expectFieldError(control, message) {
  await expect(control).toBeFocused();
  await expect(control).toHaveAttribute('aria-invalid', 'true');
  await expect(control).toHaveAccessibleDescription(message);
  await expect(control.locator('xpath=..').getByRole('alert')).toHaveText(message);
}

async function expectNoFieldError(control) {
  await expect(control).not.toHaveAttribute('aria-invalid');
  await expect(control).toHaveAccessibleDescription('');
}

for (const lang of ['en', 'ro']) {
  const words = COPY[lang];

  test(`in ${lang}, the host adds tables by name alone and corrects an invalid table in its form`, async ({
    browser,
  }) => {
    const { page, problems } = await newHost(browser);
    const { manage } = await publish(page, 'Daria', { lang, mode: 'guestList' });
    await page.goto(manage);
    await page.click('#tab-seating');
    let saves = 0;
    page.on('request', (request) => {
      if (request.method() === 'PUT' && /\/tables\//.test(request.url())) saves += 1;
    });
    const plan = page.getByRole('region', { name: words.heading });
    const add = page.locator('#addTable');
    const tables = tableRows(plan);

    const submitInvalid = async (form, submit) => {
      const name = form.getByLabel(words.tableName);
      const capacity = form.getByLabel(words.capacity);
      const before = saves;
      await name.fill(' ');
      await capacity.fill('0');
      await submit.click();
      await expectFieldError(name, words.invalidName);
      await expect(capacity).toHaveAccessibleDescription(words.invalidCapacity);
      await name.fill('Window');
      await submit.click();
      await expectFieldError(capacity, words.invalidCapacity);
      await expectNoFieldError(name);
      await expect(page.locator('#seatingStatus')).toHaveText('');
      expect(saves).toBe(before);
    };

    const addForm = add.locator('form');
    const addButton = addForm.getByRole('button', { name: words.addTable });
    await submitInvalid(addForm, addButton);
    await expect(tables).toHaveCount(0);
    await page.reload();

    for (const [index, name] of ['1', '2'].entries()) {
      if (index) await add.locator('summary').click();
      await addForm.getByLabel(words.tableName).fill(name);
      await addButton.click();
      await expect(tables).toHaveCount(index + 1);
      await expect(tables.nth(index).locator('input[type="number"]')).toHaveValue('8');
    }

    const table = tables.first();
    await table.getByText(words.edit).click();
    await submitInvalid(table.locator('.disclosure form'), table.getByRole('button', { name: words.save }));
    await expect(table.getByRole('heading')).toHaveText('1');
    await table.getByLabel(words.capacity).fill('5');
    await table.getByRole('button', { name: words.save }).click();
    await expect(table.getByRole('heading')).toHaveText('Window');
    expect(problems).toEqual([]);
  });
}

async function trackerWithTable(browser, options = {}) {
  const words = COPY.en;
  const host = await newHost(browser, options);
  const { page } = host;
  await page.goto(words.editor);
  await editorTab(page, 'rsvp');
  await page.check('#restricted');
  await editorTab(page, 'text');
  await page.fill('#title', 'Daria');
  await editorTab(page, 'share');
  await page.click('#publish');
  const manage = page.locator('#trackerLink');
  await expect(manage).toHaveAttribute('href', /manage\.html#/);
  await page.goto(await manage.getAttribute('href'));
  await page.click('#tab-seating');
  const plan = page.getByRole('region', { name: words.heading });
  const addTable = plan.getByRole('form', { name: words.addTable });
  await addTable.getByLabel(words.tableName).fill('7');
  await addTable.getByLabel(words.capacity).fill('5');
  await addTable.getByRole('button', { name: words.addTable }).click();
  await expect(tableRows(plan)).toHaveCount(1);
  await page.click('#tab-guests');
  await page.locator('#partyName').fill('Familia Radu');
  await page.locator('#defaultSeats').fill('3');
  await page.getByRole('button', { name: words.addParty }).click();
  const link = page.locator('#partyList input[readonly]');
  await expect(link).toHaveValue(/#p=/);
  const guest = await newBrowser(browser);
  await guest.page.goto(await link.inputValue());
  const reply = guest.page.locator('#personalReply');
  await accept(guest.page);
  await reply.locator('button[type="submit"]').click();
  await expect(replyStatus(reply)).toHaveText('Reply sent');
  await page.click('#tab-seating');
  await page.reload();
  return { page, plan, problems: [...host.problems, ...guest.problems] };
}

const DESKTOP = { viewport: { width: 1280, height: 1600 } };

test('the party picker and seating plan share the same assignment', async ({ browser }) => {
  const { page, plan, problems } = await trackerWithTable(browser, DESKTOP);
  await page.click('#tab-guests');
  await page.fill('#partySearch', 'Radu');
  const details = page.locator('#partyList .party-more > summary');
  await details.press('Enter');
  const picker = page.getByRole('combobox', { name: 'Table · Familia Radu' });
  await picker.selectOption({ label: '7' });
  await expect(page.locator('.party-summary')).toContainText('7');
  await expect(picker).toBeFocused();
  await details.press('Enter');
  await expect(details).toBeFocused();
  await expect(page.locator('#partySearch')).toHaveValue('Radu');
  await page.click('#tab-seating');
  await expect(tableRows(plan)).toContainText(COPY.en.seats);
  expect(problems).toEqual([]);
});

test('the host drags a party onto a table to seat it there', async ({ browser }) => {
  const { page, plan, problems } = await trackerWithTable(browser, DESKTOP);
  await expect(page.locator('#seatingUnassigned')).toHaveText('1 party has no table yet.');
  await page.locator('#seatingParties').getByText('Familia Radu', { exact: true }).dragTo(tableRows(plan));
  await expect(tableRows(plan)).toContainText(COPY.en.seats);
  await expect(page.locator('#seatingUnassigned')).toHaveText('Every party has a table.');
  await expect(page.getByRole('combobox', { name: 'Table · Familia Radu' }).locator('option:checked')).toHaveText('7');
  expect(problems).toEqual([]);
});

test('the pickers wait for the first table, and a table card seats several parties at once', async ({ browser }) => {
  const { page, problems } = await newHost(browser);
  const { manage } = await publish(page, 'Daria', { mode: 'guestList' });
  await page.goto(manage);
  await page.click('#tab-guests');
  await page.fill('#partyName', 'Ana\nDan\nMia');
  await page.getByRole('button', { name: COPY.en.addParty }).click();
  await expect(page.locator('#partyList li')).toHaveCount(3);
  await page.click('#tab-seating');
  await expect(page.locator('#seatingParties select')).toHaveCount(0);
  await expect(page.locator('#seatingUnassigned')).toHaveText('Add a table, then seat the parties at it.');
  await page.fill('#table-name-new', '7');
  await page.locator('#addTable button').click();
  const table = tableRows(page.locator('#seatingPlan'));
  await expect(table).toHaveCount(1);
  await expect(page.locator('#seatingParties select')).toHaveCount(3);
  await expect(page.locator('#addTable form')).toBeHidden();

  await table.getByText(COPY.en.seatHere).click();
  await table.getByRole('button', { name: COPY.en.seatChosen }).click();
  await expect(page.locator('#seatingStatus')).toHaveText('Choose at least one party.');
  await table.getByRole('checkbox', { name: /^Ana/ }).check();
  await table.getByRole('checkbox', { name: /^Mia/ }).check();
  await table.getByRole('button', { name: COPY.en.seatChosen }).click();
  await expect(table.locator('.seated-parties li')).toHaveText([/^Ana/, /^Mia/]);
  await expect(page.locator('#seatingUnassigned')).toHaveText('1 party has no table yet.');
  expect(problems).toEqual([]);
});

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`with ${reducedMotion} motion, a dropped party ${reducedMotion === 'reduce' ? 'animates nothing' : 'lands with an animation'}`, async ({
    browser,
  }) => {
    const { page, plan, problems } = await trackerWithTable(browser, { ...DESKTOP, reducedMotion });

    await page.evaluate(() => {
      const counts = window;
      const { animate, getAnimations } = Element.prototype;
      counts.animationCount = 0;
      counts.landingChecked = false;
      Element.prototype.animate = function (...args) {
        counts.animationCount += 1;
        return animate.apply(this, args);
      };
      Element.prototype.getAnimations = function (...args) {
        if (this.matches('#seatingTables > [data-table-id]')) counts.landingChecked = true;
        return getAnimations.apply(this, args);
      };
    });
    await page.locator('#seatingParties').getByText('Familia Radu', { exact: true }).dragTo(tableRows(plan));
    await expect(tableRows(plan)).toContainText(COPY.en.seats);
    await page.waitForFunction(() => window.landingChecked);
    expect(await page.evaluate(() => window.animationCount)).toBe(reducedMotion === 'reduce' ? 0 : 1);
    expect(problems).toEqual([]);
  });
}

test('the printed seating plan lists each table with its parties and seats', async ({ browser }) => {
  const { page, plan, problems } = await trackerWithTable(browser);
  await page.getByRole('combobox', { name: 'Table · Familia Radu' }).selectOption({ label: '7' });
  await expect(tableRows(plan).getByRole('listitem')).toHaveText('Familia Radu · 3 seats');
  await page.evaluate(() => {
    const counts = window;
    counts.printed = 0;
    window.print = () => (counts.printed += 1);
  });
  await plan.getByRole('button', { name: 'Print seating plan' }).click();
  expect(await page.evaluate(() => window.printed)).toBe(1);
  await page.emulateMedia({ media: 'print' });
  const table = tableRows(plan);
  await expect(table.getByRole('heading')).toHaveText('7');
  await expect(table).toBeVisible();
  await expect(table.getByText(COPY.en.seats)).toBeVisible();
  await expect(table.getByText('Familia Radu · 3 seats')).toBeVisible();
  await expect(table.getByRole('form')).toBeHidden();
  await expect(plan.getByRole('button', { name: 'Print seating plan' })).toBeHidden();
  await expect(plan.locator('#seatingSummary')).toBeHidden();
  await expect(page.getByRole('region', { name: 'Guest list' })).toBeHidden();
  await expect(page.locator('#seatingParties')).toBeHidden();
  await expect(page.locator('header.site')).toBeHidden();
  expect(problems).toEqual([]);
});

for (const lang of ['en', 'ro']) {
  const words = COPY[lang];

  test(`in ${lang}, only a published plan shows a seated party its table on the personal link`, async ({ browser }) => {
    const { page, problems } = await newHost(browser);
    await page.goto(words.editor);
    await editorTab(page, 'rsvp');
    await page.check('#restricted');
    await editorTab(page, 'text');
    await page.fill('#title', 'Daria');
    await editorTab(page, 'share');
    await page.click('#publish');
    const manage = page.locator('#trackerLink');
    await expect(manage).toHaveAttribute('href', /manage\.html#/);
    await page.goto(await manage.getAttribute('href'));
    await page.click('#tab-seating');
    const plan = page.getByRole('region', { name: words.heading });
    const addTable = plan.getByRole('form', { name: words.addTable });
    await addTable.getByLabel(words.tableName).fill('Window');
    await addTable.getByLabel(words.capacity).fill('4');
    await addTable.getByRole('button', { name: words.addTable }).click();
    await expect(tableRows(plan)).toHaveCount(1);
    await page.click('#tab-guests');
    const links = {};
    for (const name of ['Familia Radu', 'Sam']) {
      if (name === 'Sam') await page.click('#entrySummary');
      await page.locator('#partyName').fill(name);
      await page.getByRole('button', { name: words.addParty }).click();
      const link = page.locator('#partyList li').filter({ hasText: name }).locator('input[readonly]');
      await expect(link).toHaveValue(/#p=/);
      links[name] = await link.inputValue();
    }
    await page.click('#tab-seating');
    await page.getByRole('combobox', { name: `${words.picker} · Familia Radu` }).selectOption({ label: 'Window' });
    await expect(tableRows(plan)).toHaveCount(1);
    const summary = plan.locator('#seatingSummary');
    await expect(summary).toHaveText(words.unpublished);

    const guest = await newBrowser(browser);
    const tableRegion = guest.page.getByRole('region', { name: words.guestTable });
    const openPersonal = async (link) => {
      await guest.page.goto('about:blank');
      await guest.page.goto(link);
      await expect(guest.page.locator('#personalReply')).toBeVisible();
    };
    await openPersonal(links['Familia Radu']);
    await expect(tableRegion).toHaveCount(0);

    await plan.getByRole('button', { name: words.publish }).click();
    await expect(summary).toHaveText(words.published);
    await openPersonal(links['Familia Radu']);
    await expect(tableRegion).toContainText('Window');
    await openPersonal(links.Sam);
    await expect(tableRegion).toHaveCount(0);
    await guest.page.goto('about:blank');
    const [invitation, hash] = links['Familia Radu'].split('#');
    const personal = readCredential(`#${hash}`, 'p=');
    await guest.page.goto(viewLink(invitation, personal.id, await viewLinkSecret(personal.secret, personal.id)));
    await expect(guest.page.locator('#personalSections h2')).toContainText('Familia Radu');
    await expect(tableRegion).toHaveCount(0);
    await guest.page.goto(invitation);
    await expect(guest.page.locator('#replyNotice')).toBeVisible();
    await expect(guest.page.getByText('Window')).toHaveCount(0);

    await plan.getByRole('button', { name: words.unpublish }).click();
    await expect(summary).toHaveText(words.unpublished);
    await openPersonal(links['Familia Radu']);
    await expect(tableRegion).toHaveCount(0);
    expect([...problems, ...guest.problems]).toEqual([]);
  });
}

test('with an empty guest list, the Seating tab does not say that every party has a table', async ({ browser }) => {
  const host = await newHost(browser);
  const { manage } = await publish(host.page, 'Daria', { mode: 'guestList', fields: { date: '2099-06-20' } });
  await host.page.goto(manage);
  await host.page.click('#tab-seating');
  await expect(host.page.locator('#seatingUnassigned')).toHaveText('No parties on the guest list yet.');
  expect(host.problems).toEqual([]);
});
