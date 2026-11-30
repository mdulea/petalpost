// Fails when the Guests tab's CSV import or its row motion breaks in Chromium against the real API of
// scripts/server.js. Checks: a chosen file shows the guessed name, seats and language columns and a preview row for
// each party, with an error for each bad row; no request carries the file before the host confirms; a changed column
// mapping updates the preview; the import adds the ready parties with their seats and language; a dropped file imports
// too, in Romanian; the import refuses rows that would pass the 300-party guest list; a filter change slides the rows
// into place 30ms apart, and under reduced motion nothing moves; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/guest-import.spec.js
import { expect, test } from '@playwright/test';
import { editorStep, filterParties, newHost, recordAnimations, recordedAnimations } from './browser-setup.js';

// Publishes a guest-list invitation from the editor at path and opens its tracker on the Guests tab.
async function guestListTracker(page, path = '/editor.html?t=birthday') {
  await page.goto(path);
  await editorStep(page, 'review');
  await page.check('input[name="mode"][value="guestList"]');
  await editorStep(page, 'details');
  await page.fill('#date', '2099-06-20');
  await editorStep(page, 'review');
  await page.click('#publish');
  await expect(page.locator('#trackerLink')).toHaveAttribute('href', /manage\.html#/);
  await page.goto(await page.locator('#trackerLink').getAttribute('href'));
  await page.click('#tab-guests');
}

const csvFile = (name, text) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
const rows = (page) => page.locator('#partyList > li');
// Waits until no animation runs on the page.
const settle = (page) =>
  page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));

test('the host previews a chosen CSV file, fixes the mapping and imports the ready rows', async ({ browser }) => {
  const host = await newHost(browser);
  const { page } = host;
  await guestListTracker(page);
  const carried = [];
  page.on('request', (request) => {
    if (request.postData()?.includes('Familia Radu')) carried.push(request.url());
  });

  await page.click('#tab-import-csv');
  await page.setInputFiles(
    '#importFile',
    csvFile('guests.csv', 'Guest name;Seats;Language\nFamilia Radu;4;ro\nAna;two;en\n\nIon;;English\nEva;1;fr\n'),
  );
  await expect(page.locator('#importName')).toHaveValue('0');
  await expect(page.locator('#importSeats')).toHaveValue('1');
  await expect(page.locator('#importLang')).toHaveValue('2');
  await expect(page.locator('#importRows tr')).toHaveText([
    /^2\s*Familia Radu\s*4\s*Romanian$/,
    /^3\s*Ana\s*Enter seats from 1 to 20\.$/,
    /^5\s*Ion\s*1\s*English$/,
    /^6\s*Eva\s*Enter English or Romanian\.$/,
  ]);
  await expect(page.locator('#importSummary')).toHaveText(
    '2 parties are ready to import. 2 rows have errors and are skipped.',
  );

  await page.locator('#importSeats').selectOption('-1');
  await expect(page.locator('#importRows tr.is-error')).toHaveCount(1);
  await expect(page.locator('#importSubmit')).toHaveText('Import 3 parties');
  expect(carried).toEqual([]);

  await page.click('#importSubmit');
  await expect(page.locator('#partyStatus')).toHaveText('3 parties added to the guest list.');
  expect(carried).toHaveLength(1);
  await expect(rows(page)).toHaveCount(3);
  const radu = rows(page).filter({ hasText: 'Familia Radu' });
  await expect(radu).toContainText('Default seats: 1');
  await expect(radu).toContainText('Romanian');
  await expect(page.locator('#importPreview')).toBeHidden();
  expect(host.problems).toEqual([]);
});

test('in ro, a dropped file imports, and the import keeps the 300-party limit', async ({ browser }) => {
  const host = await newHost(browser);
  const { page } = host;
  await guestListTracker(page, '/ro/editor.html?t=botez-porumbel');
  await page.click('#tab-import-csv');
  const drop = async (text) => {
    const data = await page.evaluateHandle((text) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([text], 'invitati.csv', { type: 'text/csv' }));
      return transfer;
    }, text);
    await page.dispatchEvent('#importDrop', 'drop', { dataTransfer: data });
  };

  await drop(`Nume\n${Array.from({ length: 299 }, (_, i) => `Grup ${i + 1}`).join('\n')}\n`);
  await expect(page.locator('#importSubmit')).toHaveText('Importă 299 de grupuri');
  await page.click('#importSubmit');
  await expect(page.locator('#partyStatus')).toHaveText('299 de grupuri au fost adăugate pe lista de invitați.');
  await expect(rows(page)).toHaveCount(299);
  // The Guests rows show before the other tabs render the 299 parties, and the load clears its status once they have.
  await expect(page.locator('#manageStatus')).toHaveText('');

  await drop('Nume\nMaria\nIoana\n');
  await expect(page.locator('#importSummary')).toHaveText(
    '2 grupuri sunt pregătite pentru import. Lista de invitați poate avea cel mult 300 de grupuri.',
  );
  await expect(page.locator('#importSubmit')).toBeDisabled();
  await page.locator('#importHeader').uncheck();
  await page.click('#importCancel');
  await expect(page.locator('#importPreview')).toBeHidden();
  expect(host.problems).toEqual([]);
});

// Each row that a filter change shows again rises into place, ROW_STAGGER ms after the one before.
const RISE = [0, 30, 60, 90].map((delay) => ({ delay, from: { transform: 'translateY(12px)', opacity: 0 } }));
const rises = async (page) =>
  (await recordedAnimations(page)).map(({ delay, keyframes }) => ({ delay: delay ?? 0, from: keyframes[0] }));

for (const reducedMotion of /** @type {const} */ (['no-preference', 'reduce'])) {
  const still = reducedMotion === 'reduce';
  test(`with ${reducedMotion} motion, a filter change ${still ? 'keeps rows still' : 'slides rows 30ms apart'}`, async ({
    browser,
  }) => {
    const host = await newHost(browser, { reducedMotion });
    const { page } = host;
    await recordAnimations(page, '#partyList > li');
    await guestListTracker(page);
    await page.fill('#partyName', 'Ana\nDan\nIon\nIlie');
    await page.click('#addParty button[type="submit"]');
    await expect(rows(page)).toHaveCount(4);

    await page.fill('#partySearch', 'zz');
    await expect(rows(page).filter({ visible: true })).toHaveCount(0);
    await page.fill('#partySearch', '');
    await expect(rows(page).filter({ visible: true })).toHaveCount(4);
    expect(await rises(page)).toEqual(still ? [] : RISE);

    await filterParties(page, 'declined');
    await expect(rows(page).filter({ visible: true })).toHaveCount(0);
    await settle(page);
    await page.evaluate(() => {
      /** @type {any} */ (window).animations = [];
    });
    await filterParties(page, 'all');
    await expect(rows(page).filter({ visible: true })).toHaveCount(4);
    expect(await rises(page)).toEqual(still ? [] : RISE);
    expect(host.problems).toEqual([]);
  });
}
