// Fails when the guest page's envelope opening breaks. Checks: the personal link, the view link and the invitation
// link each start from the sealed envelope in the invitation's envelope style, with the template default for each
// property the host left out; the layers stack back, liner, card, pocket, flap, seal; the open button has focus, so a
// key press opens it; the seal glows and breaks, the flap unfolds 180 degrees in 400ms, the card slides out and
// scales to full size, and the envelope is gone; a second press plays nothing more; the skip button shows the card at
// once; under reduced motion the card shows without the envelope; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/envelope-opening.spec.js
import { expect, test } from '@playwright/test';
import { PAPER, WAX, templateEnvelope } from '../public/js/envelope.js';
import { viewLink, viewLinkSecret } from '../public/js/rsvp.js';
import { getTemplate } from '../public/js/templates.js';
import { editorStep, newBrowser, newHost } from './browser-setup.js';

// Records each Web Animations API call on a part of the opening or the card as {part, duration, keyframes} in
// window.animations, where part is the element's id or its opening- class other than opening-part.
const recordOpening = (page) =>
  page.addInitScript(() => {
    const record = /** @type {any} */ (window);
    const animate = Element.prototype.animate;
    record.animations = [];
    Element.prototype.animate = function (keyframes, options) {
      if (this.matches('.opening-part, .opening-seal-half, #previewCard')) {
        const part =
          this.id || [...this.classList].find((name) => name.startsWith('opening-') && name !== 'opening-part');
        record.animations.push({ part, duration: /** @type {any} */ (options).duration, keyframes });
      }
      return animate.call(this, keyframes, options);
    };
  });
const recorded = (page) => page.evaluate(() => /** @type {any} */ (window).animations);
const zIndex = (page, selector) =>
  page.locator(`.preview-stage > ${selector}`).evaluate((element) => Number(getComputedStyle(element).zIndex));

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

test('every guest link opens from the sealed envelope, once, with a key press', async ({ browser }) => {
  const links = await guestLinks(browser);
  const style = { ...templateEnvelope(getTemplate('wedding')), color: 'blue' };
  const guest = await newBrowser(browser);
  await recordOpening(guest.page);
  for (const [kind, link] of Object.entries(links)) {
    await guest.page.goto(link);
    const open = guest.page.getByRole('button', { name: 'Open the invitation' });
    await expect(open, kind).toBeFocused();
    await expect(guest.page.locator('.opening-back rect').first()).toHaveAttribute('fill', PAPER[style.color]);
    await expect(guest.page.locator('.opening-flap-out path').first()).toHaveAttribute('fill', PAPER[style.color]);
    await expect(guest.page.locator('.opening-liner > rect')).toHaveAttribute('fill', 'url(#opening-liner-back)');
    await expect(guest.page.locator('.opening-seal-half path').first()).toHaveAttribute('fill', WAX[style.seal]);
    const order = [];
    for (const selector of ['.opening-back', '.opening-liner', '#previewCard', '.opening-pocket', '.opening-flap']) {
      order.push(await zIndex(guest.page, selector));
    }
    order.push(await zIndex(guest.page, '.opening-seal'));
    expect(order, kind).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(order.length);

    await guest.page.keyboard.press('Enter');
    await guest.page.keyboard.press('Enter');
    await expect(guest.page.locator('.opening-part')).toHaveCount(0);
    await expect(guest.page.locator('#previewCard')).toBeFocused();
    await expect(guest.page.locator('#previewCard')).toHaveCSS('transform', 'none');
    const animations = await recorded(guest.page);
    expect(
      animations.map(({ part, duration }) => [part, duration]),
      kind,
    ).toEqual([
      ['opening-seal', 300],
      ['opening-seal-half', 350],
      ['opening-seal-half', 350],
      ['opening-flap', 400],
      ['previewCard', 450],
      ['previewCard', 500],
      ...['opening-back', 'opening-liner', 'opening-pocket', 'opening-flap', 'opening-seal', 'opening-open'].map(
        (part) => [part, 300],
      ),
      ['opening-skip', 300],
    ]);
    expect(animations[3].keyframes.map((frame) => frame.transform)).toEqual([
      'perspective(900px) rotateX(0deg)',
      'perspective(900px) rotateX(180deg)',
    ]);
    expect(animations[5].keyframes.at(-1).transform).toBe('none');
    await guest.page.evaluate(() => {
      /** @type {any} */ (window).animations = [];
    });
  }
  expect(guest.problems).toEqual([]);
});

test('the skip button shows the card at once, and reduced motion shows it without the envelope', async ({
  browser,
}) => {
  const { invitation } = await guestLinks(browser);
  const guest = await newBrowser(browser);
  await recordOpening(guest.page);
  await guest.page.goto(invitation);
  await guest.page.getByRole('button', { name: 'Skip the animation' }).click();
  await expect(guest.page.locator('.opening-part')).toHaveCount(0);
  await expect(guest.page.locator('#previewCard')).toHaveCSS('transform', 'none');
  expect(await recorded(guest.page)).toEqual([]);

  const still = await newBrowser(browser, { reducedMotion: 'reduce' });
  await recordOpening(still.page);
  await still.page.goto(invitation);
  await expect(still.page.locator('#previewCard .invite')).toBeVisible();
  await expect(still.page.locator('.opening-part')).toHaveCount(0);
  await expect(still.page.locator('#previewCard')).toHaveCSS('transform', 'none');
  expect(await recorded(still.page)).toEqual([]);
  expect([...guest.problems, ...still.problems]).toEqual([]);
});
