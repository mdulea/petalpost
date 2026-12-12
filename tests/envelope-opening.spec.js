// Fails when the guest page's envelope opening breaks. Checks: the personal link, the view link and the invitation
// link each start from the sealed envelope on its own screen, in the invitation's envelope style, with the template
// default for each property the host left out; the layers stack back, liner, card, pocket, flap, seal; the open button
// has focus, so a key press opens it; the seal glows and breaks with crumbs of wax, the flap unfolds 180 degrees in
// 400ms, the card slides out and scales to full size, and the envelope sinks and fades; a second press during the
// opening plays nothing more; once the card is out a press closes the screen and moves on to the reply area; on a phone
// the envelope fits the screen and taps open it and move on; the skip button closes the screen at once; under reduced
// motion the card shows without the envelope; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/envelope-opening.spec.js
import { devices, expect, test } from '@playwright/test';
import { PAPER, WAX, templateEnvelope } from '../public/js/envelope.js';
import { viewLink, viewLinkSecret } from '../public/js/rsvp.js';
import { getTemplate } from '../public/js/templates.js';
import { editorStep, newBrowser, newHost } from './browser-setup.js';

// A guest's browser that leaves the envelope opening to the test, unlike newBrowser, which skips it.
async function guestBrowser(browser, options = {}) {
  const guest = await newBrowser(browser, options);
  await guest.page.removeLocatorHandler(guest.page.locator('.opening-screen'));
  return guest;
}

// Records each Web Animations API call on a part of the opening or the card as {part, duration, keyframes} in
// window.animations, where part is the element's id or its opening- class other than opening-part.
const recordOpening = (page) =>
  page.addInitScript(() => {
    const record = /** @type {any} */ (window);
    const animate = Element.prototype.animate;
    record.animations = [];
    Element.prototype.animate = function (keyframes, options) {
      if (this.matches('.opening-part, .opening-seal-half, .opening-card, .opening-screen, #previewCard')) {
        const part =
          this.id || [...this.classList].find((name) => name.startsWith('opening-') && name !== 'opening-part');
        record.animations.push({ part, duration: /** @type {any} */ (options).duration, keyframes });
      }
      return animate.call(this, keyframes, options);
    };
  });
const recorded = (page) => page.evaluate(() => /** @type {any} */ (window).animations);
const zIndex = (page, selector) =>
  page.locator(`.opening-stage > ${selector}`).evaluate((element) => Number(getComputedStyle(element).zIndex));

// Publishes a guest-list wedding invitation with a blue envelope and one party, and gives its three guest links.
async function guestLinks(browser) {
  const host = await newHost(browser);
  await host.page.goto('editor.html?t=wedding');
  await host.page.fill('#title', 'Elena & Toma');
  await editorStep(host.page, 'envelope');
  await host.page.click('label:has(> input[data-envelope="color"][value="blue"])');
  await editorStep(host.page, 'review');
  await host.page.check('input[name="mode"][value="guestList"]');
  await host.page.click('#publish');
  await expect(host.page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
  const invitation = await host.page.locator('#eventLink').inputValue();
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

// Where each guest link moves the focus once the screen closes: the reply sections of a personal or view link, and the
// card of a guest-list invitation link, which has no reply form.
const REPLY_AREA = { personal: '#personalSections', view: '#personalSections', invitation: '#previewCard' };
const ENVELOPE_FADE = ['opening-back', 'opening-liner', 'opening-pocket', 'opening-flap', 'opening-seal'];

test('every guest link opens from the sealed envelope, once, with a key press, and moves on to the reply area', async ({
  browser,
}) => {
  const links = await guestLinks(browser);
  const style = { ...templateEnvelope(getTemplate('wedding')), color: 'blue' };
  const guest = await guestBrowser(browser);
  await recordOpening(guest.page);
  for (const [kind, link] of Object.entries(links)) {
    await guest.page.goto(link);
    const screen = guest.page.getByRole('dialog', { name: 'Open the invitation' });
    await expect(screen, kind).toBeVisible();
    const open = screen.getByRole('button', { name: 'Open the invitation' });
    await expect(open, kind).toBeFocused();
    await expect(screen.locator('.opening-hint')).toHaveText('Tap to open the envelope');
    await expect(screen.locator('.opening-back rect').first()).toHaveAttribute('fill', PAPER[style.color]);
    await expect(screen.locator('.opening-flap-out path').first()).toHaveAttribute('fill', PAPER[style.color]);
    await expect(screen.locator('.opening-liner > rect')).toHaveAttribute('fill', 'url(#opening-liner-back)');
    await expect(screen.locator('.opening-seal-half path').first()).toHaveAttribute('fill', WAX[style.seal]);
    const order = [];
    for (const selector of ['.opening-back', '.opening-liner', '.opening-card', '.opening-pocket', '.opening-flap']) {
      order.push(await zIndex(guest.page, selector));
    }
    order.push(await zIndex(guest.page, '.opening-seal'));
    expect(order, kind).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(order.length);

    await guest.page.keyboard.press('Enter');
    await guest.page.keyboard.press('Enter');
    await expect(screen.locator('.opening-crumb')).toHaveCount(6);
    await expect(screen.locator('.opening-stage')).toHaveClass(/is-revealed/);
    const next = screen.getByRole('button', { name: 'Tap to continue' });
    await expect(next, kind).toBeFocused();
    await expect(screen.locator('.opening-hint')).toHaveText('Tap to continue');
    // The finished slide holds the card at its full size, as the identity matrix.
    await expect(screen.locator('.opening-card')).toHaveCSS('transform', /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    const animations = await recorded(guest.page);
    expect(
      animations.map(({ part, duration }) => [part, duration]),
      kind,
    ).toEqual([
      ['opening-seal', 300],
      ['opening-seal-half', 350],
      ['opening-seal-half', 350],
      ['opening-flap', 400],
      ['opening-card', 650],
      ['opening-card', 700],
      ...ENVELOPE_FADE.map((part) => [part, 500]),
    ]);
    expect(animations[3].keyframes.map((frame) => frame.transform)).toEqual([
      'perspective(900px) rotateX(0deg)',
      'perspective(900px) rotateX(180deg)',
    ]);
    expect(animations[5].keyframes.at(-1).transform).toBe('none');

    await guest.page.keyboard.press('Enter');
    await expect(guest.page.locator('.opening-screen')).toHaveCount(0);
    await expect(guest.page.locator('html')).not.toHaveClass(/has-opening/);
    await expect(guest.page.locator(REPLY_AREA[kind]), kind).toBeFocused();
    await expect(guest.page.locator('#previewCard .invite')).toBeVisible();
    expect((await recorded(guest.page)).slice(animations.length).map(({ part, duration }) => [part, duration])).toEqual(
      [['opening-screen', 350]],
    );
    await guest.page.evaluate(() => {
      /** @type {any} */ (window).animations = [];
    });
  }
  expect(guest.problems).toEqual([]);
});

test('on a phone the envelope fits the screen, a tap opens it and another moves on to the reply sections', async ({
  browser,
}) => {
  const { personal } = await guestLinks(browser);
  const { defaultBrowserType, ...phone } = devices['Pixel 7'];
  const guest = await guestBrowser(browser, phone);
  await guest.page.goto(personal);
  const screen = guest.page.locator('.opening-screen');
  await expect(screen).toBeVisible();
  const viewport = guest.page.viewportSize();
  for (const selector of ['.opening-back', '.opening-flap', '.opening-hint']) {
    const box = await screen.locator(selector).boundingBox();
    expect(box.x, selector).toBeGreaterThanOrEqual(0);
    expect(box.y, selector).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, selector).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height, selector).toBeLessThanOrEqual(viewport.height);
  }
  await screen.tap({ position: { x: viewport.width / 2, y: viewport.height / 2 } });
  await expect(screen.locator('.opening-stage')).toHaveClass(/is-revealed/);
  await screen.tap({ position: { x: viewport.width / 2, y: viewport.height / 2 } });
  await expect(screen).toHaveCount(0);
  await expect(guest.page.locator('#personalSections')).toBeFocused();
  await expect(guest.page.locator('#personalSections')).toBeInViewport();
  expect(guest.problems).toEqual([]);
});

test('the skip button closes the screen at once, and reduced motion shows the card without the envelope', async ({
  browser,
}) => {
  const { invitation } = await guestLinks(browser);
  const guest = await guestBrowser(browser);
  await recordOpening(guest.page);
  await guest.page.goto(invitation);
  await guest.page.getByRole('button', { name: 'Skip the animation' }).click();
  await expect(guest.page.locator('.opening-screen')).toHaveCount(0);
  await expect(guest.page.locator('#previewCard .invite')).toBeVisible();
  await expect(guest.page.locator('#previewCard')).toHaveCSS('transform', 'none');
  expect((await recorded(guest.page)).map(({ part, duration }) => [part, duration])).toEqual([['opening-screen', 350]]);

  const still = await guestBrowser(browser, { reducedMotion: 'reduce' });
  await recordOpening(still.page);
  await still.page.goto(invitation);
  await expect(still.page.locator('#previewCard .invite')).toBeVisible();
  await expect(still.page.locator('.opening-screen, .opening-part')).toHaveCount(0);
  await expect(still.page.locator('#previewCard')).toHaveCSS('transform', 'none');
  expect(await recorded(still.page)).toEqual([]);
  expect([...guest.problems, ...still.problems]).toEqual([]);
});
