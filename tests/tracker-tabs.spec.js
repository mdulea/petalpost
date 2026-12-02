// Checks the tracker's tabs and its Overview tab in Chromium against the real API of scripts/server.js: an open
// invitation shows the Overview, Guests, Messages, Wishes and Settings tabs and hides Seating. The Overview rolls its
// totals up, sweeps the ring in 450ms to the share of yes replies, lists the newest reply first, downloads
// the PNG and shares the invitation link; a click and the arrow keys open a tab, and a reload keeps it; under reduced
// motion the totals and the ring show their values without an animation; a guest-list invitation shows every tab and
// the countdowns on the Overview, and the Write an update and Send reminders actions open the Messages tab at those
// sections.
// Run: pnpm test:browser tests/tracker-tabs.spec.js
import { expect, test } from '@playwright/test';
import { editorStep, newBrowser, newHost, publish, recordAnimations, recordedAnimations } from './browser-setup.js';

// Sends a reply on the open invitation in a browser of its own.
async function reply(browser, invitation, name, attending, partySize = 1) {
  const guest = await newBrowser(browser);
  await guest.page.goto(invitation);
  await guest.page.fill('#guestName', name);
  await guest.page.check(`input[name="attending"][value="${attending ? 'yes' : 'no'}"]`);
  if (attending) await guest.page.fill('#partySize', String(partySize));
  await guest.page.click('#sendReply');
  await expect(guest.page.locator('#replyOutcome')).toBeVisible();
  return guest.problems;
}

const shownTabs = (page) => page.locator('#trackerTabs [role="tab"]:visible');
const MOTION = '#ringFill, #ringCenter, #overviewTotals strong';
// The duration of each recorded animation of the ring and of the totals' count clocks, in order.
const overviewMotion = async (page) =>
  (await recordedAnimations(page)).map(({ id, duration }) => [id || 'count', Math.round(duration)]);

test('an open invitation opens on the Overview tab, and a reload keeps the open tab', async ({ browser }) => {
  const host = await newHost(browser);
  const { invitation, manage } = await publish(host.page, 'Zoe turns 30');
  const guests = [
    ...(await reply(browser, invitation, 'Sam', true, 2)),
    ...(await reply(browser, invitation, 'Ana', false)),
    ...(await reply(browser, invitation, 'Lee', true, 3)),
  ];

  await recordAnimations(host.page, MOTION);
  await host.page.goto(manage);
  await expect(shownTabs(host.page)).toHaveText(['Overview', 'Guests', 'Messages', 'Wishes', 'Settings']);
  await expect(host.page.locator('#tab-overview')).toHaveAttribute('aria-selected', 'true');
  await expect(host.page.locator('#overviewTotals li')).toHaveText([
    /^3\s+replies$/,
    /^2\s+yes$/,
    /^1\s+no$/,
    /^5\s+people attending$/,
  ]);
  expect(await overviewMotion(host.page)).toEqual([
    ['count', expect.any(Number)],
    ['count', expect.any(Number)],
    ['count', expect.any(Number)],
    ['count', expect.any(Number)],
    ['ringFill', 450],
    ['ringCenter', 450],
  ]);
  await expect(host.page.locator('#ringPercent')).toHaveText('67%');
  await expect(host.page.locator('#ringLabel')).toHaveText('2 of 3 said yes');
  await expect(host.page.locator('#recentReplies li').first()).toContainText('Lee');
  await expect(host.page.locator('#recentReplies li')).toHaveCount(3);
  await expect(host.page.locator('#quickUpdate')).toBeHidden();
  const download = host.page.waitForEvent('download');
  await host.page.click('#quickPng');
  expect((await download).suggestedFilename()).toBe('zoe-turns-30.png');
  await host.page.evaluate(() => {
    navigator.share = async (data) => {
      /** @type {any} */ (window).shared = data;
    };
  });
  await host.page.click('#quickShare');
  expect(await host.page.evaluate(() => /** @type {any} */ (window).shared)).toEqual({ url: invitation });

  await host.page.click('#tab-guests');
  await expect(host.page.locator('#panel-guests')).toBeVisible();
  await expect(host.page.locator('#panel-overview')).toBeHidden();
  expect(new URL(host.page.url()).searchParams.get('tab')).toBe('guests');
  await host.page.keyboard.press('ArrowRight');
  await expect(host.page.locator('#tab-messages')).toBeFocused();
  await expect(host.page.locator('#tab-messages')).toHaveAttribute('aria-selected', 'true');
  await expect(host.page.locator('#eventLink')).toBeVisible();

  await host.page.reload();
  await expect(host.page.locator('#tab-messages')).toHaveAttribute('aria-selected', 'true');
  await expect(host.page.locator('#eventLink')).toBeVisible();
  await expect(host.page.locator('#panel-overview')).toBeHidden();
  expect([...host.problems, ...guests]).toEqual([]);
});

test('under reduced motion the Overview shows its totals and ring without animation', async ({ browser }) => {
  const host = await newHost(browser, { reducedMotion: 'reduce' });
  const { invitation, manage } = await publish(host.page, 'Zoe turns 30');
  const guests = await reply(browser, invitation, 'Sam', true, 4);
  await recordAnimations(host.page, MOTION);
  await host.page.goto(manage);
  await expect(host.page.locator('#overviewTotals li').last()).toHaveText(/^4\s+people attending$/);
  expect(await recordedAnimations(host.page)).toEqual([]);
  await expect(host.page.locator('#ringPercent')).toHaveText('100%');
  expect([...host.problems, ...guests]).toEqual([]);
});

test('a guest-list invitation shows every tab, and the quick actions open the Messages tab', async ({ browser }) => {
  const host = await newHost(browser);
  await host.page.goto('/editor.html?t=birthday');
  await editorStep(host.page, 'review');
  await host.page.check('input[name="mode"][value="guestList"]');
  await editorStep(host.page, 'design');
  await host.page.fill('#title', 'Daria');
  await editorStep(host.page, 'details');
  await host.page.fill('#date', '2099-06-20');
  await editorStep(host.page, 'review');
  await host.page.click('#publish');
  await expect(host.page.locator('#trackerLink')).toHaveAttribute('href', /manage\.html#/);
  await host.page.goto(await host.page.locator('#trackerLink').getAttribute('href'));

  await expect(shownTabs(host.page)).toHaveText(['Overview', 'Guests', 'Seating', 'Messages', 'Wishes', 'Settings']);
  await expect(host.page.locator('#deletionCountdown')).toBeVisible();
  await host.page.click('#tab-guests');
  await host.page.fill('#partyName', 'Familia Radu\nAna');
  await host.page.click('#addParty button[type="submit"]');
  await expect(host.page.locator('#partyList li')).toHaveCount(2);

  await host.page.click('#tab-overview');
  await expect(host.page.locator('#overviewTotals li')).toHaveText([
    /^0\s+accepted seats$/,
    /^0\s+declined parties$/,
    /^2\s+parties without a reply$/,
  ]);
  await expect(host.page.locator('#ringLabel')).toHaveText('0 of 2 parties replied');
  await expect(host.page.locator('#noRecentReplies')).toBeVisible();

  await host.page.click('#quickReminders');
  await expect(host.page.locator('#tab-messages')).toHaveAttribute('aria-selected', 'true');
  await expect(host.page.locator('#h-reminders')).toBeFocused();
  await expect(host.page.locator('#reminderList li')).toHaveCount(2);
  await host.page.click('#tab-overview');
  await host.page.click('#quickUpdate');
  await expect(host.page.locator('#updateText')).toBeFocused();
  expect(host.problems).toEqual([]);
});
