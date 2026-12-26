// Checks the tracker's tabs and its Overview tab in Chromium against the real API of scripts/server.js: an open
// invitation shows the Overview, Guests, Messages, Wishes and Settings tabs and hides Seating. The Overview rolls its
// stat cards up, sweeps a breakdown donut segment for each answer in 450ms around the number of replies, lists the
// newest reply first, downloads the PNG, shares the invitation link and links Edit invitation to the invitation's
// draft; a click and the arrow keys open a tab, and a reload keeps it; under reduced motion the stat cards and the
// donut show their values without an animation; a guest-list invitation shows every tab, counts parties in its stat
// cards and donut, shows the days left and the countdowns on the Overview, and the Write an update and Send reminders
// actions open the Messages tab at those sections; on a phone the open tab scrolls into view in its row.
// Run: pnpm test:browser tests/tracker-tabs.spec.js
import {
  editorTab,
  expect,
  newBrowser,
  newHost,
  publish,
  recordAnimations,
  recordedAnimations,
  test,
} from './browser-setup.js';

// Sends a reply on the open invitation in a browser of its own.
async function reply(browser, invitation, name, attending, partySize = 1) {
  const guest = await newBrowser(browser);
  await guest.page.goto(invitation);
  await guest.page.fill('#guestName', name);
  await guest.page.check(`input[name="attending"][value="${attending ? 'yes' : 'no'}"]`);
  if (attending) await guest.page.selectOption('#partySize', String(partySize));
  await guest.page.click('#sendReply');
  await expect(guest.page.locator('#replySaved')).toBeVisible();
  return guest.problems;
}

const shownTabs = (page) => page.locator('#trackerTabs [role="tab"]:visible');
const MOTION = '.ring-segment, #ringCenter, #overviewTotals strong';
// The duration of each recorded animation of the donut's segments and center and of the stat cards' count clocks, in
// order.
const overviewMotion = async (page) =>
  (await recordedAnimations(page)).map(({ id, keyframes, duration }) => [
    id || (keyframes[0]?.strokeDasharray ? 'segment' : 'count'),
    Math.round(duration),
  ]);

test('an open invitation opens on the Overview tab, and a reload keeps the open tab', async ({ browser }) => {
  const host = await newHost(browser);
  const { invitation, manage } = await publish(host.page, 'Zoe turns 30', { fields: { date: '2099-06-20' } });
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
    /^5\s+Attending\s+Guests$/,
    /^1\s+Declined\s+Replies$/,
    /^3\s+Replies\s+Received$/,
    /^(\d+\s+(Days?|Hours?) left\s+Until the event|–\s+No date set)\s*$/,
  ]);
  const counts = (await host.page.locator('#overviewTotals strong').allTextContents()).filter((t) => t !== '–');
  expect(await overviewMotion(host.page)).toEqual([
    ...counts.map(() => ['count', expect.any(Number)]),
    ['segment', 450],
    ['segment', 450],
    ['ringCenter', 450],
  ]);
  await expect(host.page.locator('#ringSegments .ring-segment')).toHaveCount(2);
  await expect(host.page.locator('#ringPercent')).toHaveText('3');
  await expect(host.page.locator('#ringLabel')).toHaveText('Replies');
  await expect(host.page.locator('#breakdownLegend li')).toHaveText(['Attending (2)', 'Declined (1)']);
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
  const id = invitation.split('/').pop();
  await expect(host.page.getByRole('link', { name: 'Edit invitation' })).toHaveAttribute(
    'href',
    `/editor.html?event=${id}`,
  );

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

test('under reduced motion the Overview shows its stat cards and donut without animation', async ({ browser }) => {
  const host = await newHost(browser, { reducedMotion: 'reduce' });
  const { invitation, manage } = await publish(host.page, 'Zoe turns 30');
  const guests = await reply(browser, invitation, 'Sam', true, 4);
  await recordAnimations(host.page, MOTION);
  await host.page.goto(manage);
  await expect(host.page.locator('#overviewTotals li').first()).toHaveText(/^4\s+Attending\s+Guests$/);
  expect(await recordedAnimations(host.page)).toEqual([]);
  await expect(host.page.locator('#ringPercent')).toHaveText('1');
  await expect(host.page.locator('#breakdownLegend li')).toHaveText(['Attending (1)', 'Declined (0)']);
  expect([...host.problems, ...guests]).toEqual([]);
});

test('a guest-list invitation shows every tab, and the quick actions open the Messages tab', async ({ browser }) => {
  const host = await newHost(browser);
  await host.page.goto('/editor.html?t=birthday');
  await editorTab(host.page, 'rsvp');
  await host.page.check('#restricted');
  await editorTab(host.page, 'text');
  await host.page.fill('#title', 'Daria');
  await editorTab(host.page, 'details');
  await host.page.fill('#date', '2099-06-20');
  await editorTab(host.page, 'share');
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
    /^0\s+Attending\s+Seats$/,
    /^0\s+Declined\s+Parties$/,
    /^2\s+Pending\s+No reply$/,
    /^\d+\s+Days left\s+Until the event$/,
  ]);
  await expect(host.page.locator('#ringPercent')).toHaveText('2');
  await expect(host.page.locator('#ringLabel')).toHaveText('Parties invited');
  await expect(host.page.locator('#breakdownLegend li')).toHaveText(['Attending (0)', 'Declined (0)', 'Pending (2)']);
  await expect(host.page.locator('#ringSegments .ring-segment')).toHaveCount(1);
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

test('on a phone the open tab scrolls into view, also after a reload', async ({ browser }) => {
  const host = await newHost(browser, { viewport: { width: 390, height: 844 } });
  const { manage } = await publish(host.page, 'Zoe turns 30');
  await host.page.goto(manage);
  const settings = host.page.locator('#tab-settings');
  await expect(settings).not.toBeInViewport({ ratio: 1 });
  await settings.click();
  await host.page.reload();
  await expect(settings).toHaveAttribute('aria-selected', 'true');
  await expect(settings).toBeInViewport({ ratio: 1 });
  expect(await host.page.evaluate(() => scrollY)).toBe(0);
  expect(host.problems).toEqual([]);
});
