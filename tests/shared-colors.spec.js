import { expect, newHost, openTracker, publish, test } from './browser-setup.js';

const PENDING = 'rgb(166, 113, 68)';
const STRONG_LINE = 'rgb(217, 195, 198)';
const RAISED = 'rgba(68, 24, 34, 0.082) 0px 12px 40px 0px';

test('a party without a reply has one pending color in the chart, the legend and its status', async ({ browser }) => {
  const { page, problems } = await newHost(browser);
  const { manage } = await publish(page, 'Zoe turns 30', { mode: 'guestList', fields: { date: '2099-06-20' } });
  await openTracker(page, manage);
  await page.click('#tab-guests');
  await page.fill('#partyName', 'Familia Radu');
  await page.click('#addParty button[type="submit"]');

  await expect(page.locator('#partyList .status-pill.is-pending')).toHaveCSS(
    'box-shadow',
    `${PENDING} 0px 0px 0px 1.5px inset`,
  );
  await expect(page.locator('#ringSegments .is-pending')).toHaveCSS('stroke', PENDING);
  const legend = page.locator('#breakdownLegend .is-pending');
  await expect(legend).toHaveText('No reply yet (1)');
  expect(await legend.evaluate((item) => getComputedStyle(item, '::before').backgroundColor)).toBe(PENDING);

  await expect(page.locator('.filter-chip').filter({ hasText: 'Declined' })).toHaveCSS('border-top-color', STRONG_LINE);
  await expect(page.locator('#importDrop')).toHaveCSS('border-top-color', STRONG_LINE);
  expect(problems).toEqual([]);
});

test('cards and dividers keep their colors on the account, help and privacy pages', async ({ browser }) => {
  const { page, problems } = await newHost(browser);
  await page.goto('account-settings.html');
  await expect(page.locator('#settings-email')).toBeVisible();
  await expect(page.locator('#settings-email')).toHaveCSS('box-shadow', RAISED);

  await page.goto('help.html');
  await expect(page.locator('.help-contact')).toHaveCSS('box-shadow', RAISED);
  await expect(page.locator('header .drop > div').first()).toHaveCSS('box-shadow', RAISED);
  await expect(page.locator('.faq-group h2').first()).toHaveCSS('border-bottom-color', STRONG_LINE);

  await page.goto('privacy.html');
  await expect(page.locator('.legal-head')).toHaveCSS('border-bottom-color', STRONG_LINE);
  expect(problems).toEqual([]);
});
