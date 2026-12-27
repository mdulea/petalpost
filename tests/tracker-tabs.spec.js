// Checks the tracker's tabs and its Overview tab in Chromium against the real API of scripts/server.js: an open
// invitation shows the Overview, Guests, Wishes and Settings tabs and hides Seating and Messages. The Overview rolls
// its stat cards up, sweeps a breakdown donut segment for each answer in 450ms around the number of replies, lists the
// newest reply first, offers the live link and the PNG from its one Share button, and links Edit invitation to the
// invitation's draft; a click and the arrow keys open a tab, and a reload keeps it; under reduced motion the stat cards
// and the donut show their values without an animation; a guest-list invitation shows every tab, counts parties in its
// stat cards and donut, shows the days left on the Overview and the deletion date on Guests, and holds the update and
// the reminders in Messages; on a phone every tab shows without scrolling.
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
  await expect(shownTabs(host.page)).toHaveText(['Overview', 'Guests', 'Wishes', 'Settings']);
  await expect(host.page.locator('#tab-overview')).toHaveAttribute('aria-selected', 'true');
  await expect(host.page.locator('#overviewTotals li')).toHaveText([
    /^5\s+People coming\s*$/,
    /^1\s+Reply says no\s*$/,
    /^3\s+Replies received\s*$/,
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
  await expect(host.page.locator('#breakdownLegend li')).toHaveText(['Yes (2)', 'No (1)']);
  await expect(host.page.locator('#recentReplies li').first()).toContainText('Lee');
  await expect(host.page.locator('#recentReplies li')).toHaveCount(3);
  // The one Share button offers the live link, and the image from the same sheet.
  await host.page.click('#quickShare');
  await expect(host.page.locator('#eventLink')).toHaveAttribute('href', invitation);
  await expect(host.page.locator('#publish')).toHaveCount(0);
  await host.page.check('#shareForm [value="image"]');
  const download = host.page.waitForEvent('download');
  await host.page.click('#shareFile');
  expect((await download).suggestedFilename()).toBe('zoe-turns-30.png');
  await host.page.keyboard.press('Escape');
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
  await expect(host.page.locator('#tab-wishes')).toBeFocused();
  await expect(host.page.locator('#tab-wishes')).toHaveAttribute('aria-selected', 'true');
  await expect(host.page.locator('#trackerWishes')).toBeVisible();

  await host.page.reload();
  await expect(host.page.locator('#tab-wishes')).toHaveAttribute('aria-selected', 'true');
  await expect(host.page.locator('#trackerWishes')).toBeVisible();
  await expect(host.page.locator('#panel-overview')).toBeHidden();
  expect([...host.problems, ...guests]).toEqual([]);
});

test('under reduced motion the Overview shows its stat cards and donut without animation', async ({ browser }) => {
  const host = await newHost(browser, { reducedMotion: 'reduce' });
  const { invitation, manage } = await publish(host.page, 'Zoe turns 30');
  const guests = await reply(browser, invitation, 'Sam', true, 4);
  await recordAnimations(host.page, MOTION);
  await host.page.goto(manage);
  await expect(host.page.locator('#overviewTotals li').first()).toHaveText(/^4\s+People coming\s*$/);
  expect(await recordedAnimations(host.page)).toEqual([]);
  await expect(host.page.locator('#ringPercent')).toHaveText('1');
  await expect(host.page.locator('#breakdownLegend li')).toHaveText(['Yes (1)', 'No (0)']);
  expect([...host.problems, ...guests]).toEqual([]);
});

test('a guest-list invitation shows every tab, and Messages holds the update and the reminders', async ({
  browser,
}) => {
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
  await expect(host.page.locator('#countdowns')).toBeHidden();
  await host.page.click('#tab-guests');
  await expect(host.page.locator('#deletionNote')).toBeVisible();
  await host.page.fill('#partyName', 'Familia Radu\nAna');
  await host.page.click('#addParty button[type="submit"]');
  await expect(host.page.locator('#partyList li')).toHaveCount(2);

  await host.page.click('#tab-overview');
  await expect(host.page.locator('#overviewTotals li')).toHaveText([
    /^0\s+People coming\s*$/,
    /^0\s+Parties declined\s*$/,
    /^2\s+Parties without a reply\s*$/,
    /^\d+\s+Days left\s+Until the event$/,
  ]);
  await expect(host.page.locator('#ringPercent')).toHaveText('2');
  await expect(host.page.locator('#ringLabel')).toHaveText('Parties invited');
  await expect(host.page.locator('#breakdownLegend li')).toHaveText(['Yes (0)', 'No (0)', 'No reply yet (2)']);
  await expect(host.page.locator('#ringSegments .ring-segment')).toHaveCount(1);
  await expect(host.page.locator('#noRecentReplies')).toBeVisible();

  await host.page.click('#tab-messages');
  await expect(host.page.locator('#reminderList li')).toHaveCount(2);
  await expect(host.page.locator('#updateText')).toBeVisible();
  expect(host.problems).toEqual([]);
});

test('on a phone every tab shows without scrolling, and a reload keeps the open one', async ({ browser }) => {
  const host = await newHost(browser, { viewport: { width: 390, height: 844 } });
  const { manage } = await publish(host.page, 'Zoe turns 30', { mode: 'guestList' });
  await host.page.goto(manage);
  await expect(shownTabs(host.page)).toHaveCount(6);
  for (const tab of await shownTabs(host.page).all()) await expect(tab).toBeInViewport({ ratio: 1 });
  const settings = host.page.locator('#tab-settings');
  await settings.click();
  await host.page.reload();
  await expect(settings).toHaveAttribute('aria-selected', 'true');
  await expect(settings).toBeInViewport({ ratio: 1 });
  expect(await host.page.evaluate(() => scrollY)).toBe(0);
  expect(host.problems).toEqual([]);
});
