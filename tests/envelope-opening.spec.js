// Fails when the envelope opening of the guest page breaks. Checks: the personal link, the view link and the invitation
// link each start from the sealed envelope in the invitation's style, with the template default for each property the
// host left out, and hide the event details; a key press on the envelope opens it: the seal gives, the flap swings up
// and the card turns out of the pocket on their own animations, then the details show with the focus on their heading;
// a second press during the opening changes nothing; "View envelope" seals it again; on a phone the envelope and its
// button fit the screen and a tap opens it; the skip button shows the details at once; under reduced motion the
// details show without any animation; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/envelope-opening.spec.js
import { devices, expect, test } from '@playwright/test';
import { PAPER, WAX, templateEnvelope } from '../public/js/envelope.js';
import { viewLink, viewLinkSecret } from '../public/js/rsvp.js';
import { getTemplate } from '../public/js/templates.js';
import { editorTab, newBrowser, newHost } from './browser-setup.js';

// A guest's browser that leaves the envelope opening to the test, unlike newBrowser, which skips it.
async function guestBrowser(browser, options = {}) {
  const guest = await newBrowser(browser, options);
  await guest.page.removeLocatorHandler(guest.page.locator('.guestPage .welcome'));
  return guest;
}

// Publishes a guest-list wedding invitation with a blue envelope and one party, and gives its three guest links.
async function guestLinks(browser) {
  const host = await newHost(browser);
  await host.page.goto('editor.html?t=wedding');
  await host.page.fill('#title', 'Elena & Toma');
  await editorTab(host.page, 'envelope');
  await host.page.click('[data-act="swatch"][data-value="color:blue"]');
  await editorTab(host.page, 'rsvp');
  await host.page.check('#restricted');
  await editorTab(host.page, 'share');
  await host.page.click('#publish');
  await expect(host.page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
  const invitation = await host.page.locator('#eventLink').getAttribute('href');
  await host.page.goto(await host.page.locator('#trackerLink').getAttribute('href'));
  await host.page.click('#tab-guests');
  await host.page.locator('#partyName').fill('Familia Radu');
  await host.page.getByRole('button', { name: 'Add to guest list' }).click();
  const row = host.page.locator('#partyList li').filter({ hasText: 'Familia Radu' });
  const personal = await row.getByRole('textbox', { name: / · Familia Radu$/ }).inputValue();
  const [id, secret] = new URL(personal).hash.slice('#p='.length).split('.');
  const view = viewLink(invitation, id, await viewLinkSecret(secret, id));
  return { personal, view, invitation };
}

// The names of the keyframe animations that run inside the envelope.
const motions = (page) =>
  page
    .locator('.openEnvelope')
    .evaluate((el) => [
      ...new Set(el.getAnimations({ subtree: true }).map((a) => /** @type {CSSAnimation} */ (a).animationName)),
    ]);

test('every guest link starts from the sealed envelope, and a key press opens it to the event details', async ({
  browser,
}) => {
  test.slow();
  const links = await guestLinks(browser);
  const style = { ...templateEnvelope(getTemplate('wedding')), color: 'blue' };
  const guest = await guestBrowser(browser);
  const { page } = guest;
  for (const [kind, link] of Object.entries(links)) {
    await page.goto(link);
    const welcome = page.locator('.welcome:not(.landingTable)');
    const envelope = page.locator('.openEnvelope');
    await expect(welcome, kind).toBeVisible();
    await expect(page.locator('.guestBody')).toBeHidden();
    await expect(page.locator('.salutation')).toHaveText(kind === 'invitation' ? 'You’re invited' : 'For Familia Radu');
    await expect(envelope.locator('.envelope')).toHaveAttribute(
      'style',
      `--paper-color:${PAPER[style.color]};--wax:${WAX[style.seal]}`,
    );
    await expect(envelope).toHaveAccessibleName('Open invitation');
    await envelope.focus();
    await page.keyboard.press('Enter');
    await expect(welcome).toHaveClass(/opening/);
    expect(await motions(page), kind).toEqual(expect.arrayContaining(['pressure', 'hinge', 'withdraw', 'turnPrint']));
    await expect(page.locator('.skipOpening')).toBeFocused();
    // The envelope is inert while it opens, so another press does not start it again.
    await expect(envelope).toHaveAttribute('inert', '');
    await expect(page.locator('.guestDetails h2'), kind).toBeFocused({ timeout: 15_000 });
    await expect(welcome).toBeHidden();
    await expect(page.locator('.guestArt .card')).toBeVisible();
    await expect(page.locator('.landingTable')).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'View envelope' }).click();
  await expect(page.locator('.openEnvelope')).toBeFocused();
  await expect(page.locator('.guestBody')).toBeHidden();
  expect(guest.problems).toEqual([]);
});

test('on a phone the envelope fits the screen, and a tap opens it', async ({ browser }) => {
  const { personal } = await guestLinks(browser);
  const { defaultBrowserType, ...phone } = devices['Pixel 7'];
  const guest = await guestBrowser(browser, phone);
  await guest.page.goto(personal);
  await expect(guest.page.locator('.welcome')).toBeVisible();
  const viewport = guest.page.viewportSize();
  for (const selector of ['.welcomeTitle', '.openEnvelope', '.welcome > .btn']) {
    const box = await guest.page.locator(selector).boundingBox();
    expect(box.x, selector).toBeGreaterThanOrEqual(0);
    expect(box.y, selector).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, selector).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height, selector).toBeLessThanOrEqual(viewport.height);
  }
  await guest.page.locator('.openEnvelope').tap();
  await expect(guest.page.locator('.guestDetails h2')).toBeFocused({ timeout: 15_000 });
  await guest.page.locator('[data-act="toReply"]').tap();
  await expect(guest.page.locator('#personalReply')).toBeInViewport();
  expect(guest.problems).toEqual([]);
});

test('the skip button shows the details at once, and reduced motion opens them without animation', async ({
  browser,
}) => {
  const { invitation } = await guestLinks(browser);
  const guest = await guestBrowser(browser);
  await guest.page.goto(invitation);
  await guest.page.locator('.welcome > .btn').click();
  await guest.page.getByRole('button', { name: 'Skip animation' }).click();
  await expect(guest.page.locator('.welcome')).toBeHidden();
  await expect(guest.page.locator('.guestDetails h2')).toBeFocused();
  expect(await guest.page.locator('.guestArt .card').evaluate((el) => el.getAnimations().length)).toBe(0);

  const still = await guestBrowser(browser, { reducedMotion: 'reduce' });
  await still.page.goto(invitation);
  await still.page.locator('.welcome > .btn').click();
  await expect(still.page.locator('.guestDetails h2')).toBeFocused();
  expect(await still.page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect([...guest.problems, ...still.problems]).toEqual([]);
});
