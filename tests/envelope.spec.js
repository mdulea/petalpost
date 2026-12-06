// Fails when the editor's Envelope step breaks. Checks: the step shows the template's default envelope style in
// English and Romanian; each choice changes the preview; a new envelope color or liner fades a new layer in over
// 200ms and leaves one layer; a new seal color or emblem presses the seal over 450ms; the initials emblem shows the
// up to three initials the host types, not the event name, and typing them picks it; the sealed view shows the closed
// envelope; under reduced motion no envelope element animates; a reload keeps the choices, and a republish keeps the
// published envelope style with its initials; no page breaks the Content-Security-Policy or throws.
// Run: pnpm test:browser tests/envelope.spec.js
import { templateEnvelope } from '../public/js/envelope.js';
import { getTemplate } from '../public/js/templates.js';
import { editorStep, expect, newHost, test } from './browser-setup.js';

// Records each Web Animations API call on an envelope layer or the seal as {target, duration} in window.animations.
const recordEnvelopeAnimations = (page) =>
  page.addInitScript(() => {
    const record = /** @type {any} */ (window);
    const animate = Element.prototype.animate;
    record.animations = [];
    Element.prototype.animate = function (keyframes, options) {
      if (this.matches('.envelope-art, .envelope-seal')) {
        const duration = typeof options === 'number' ? options : options?.duration;
        record.animations.push({ target: this.getAttribute('class'), duration });
      }
      return animate.call(this, keyframes, options);
    };
  });
const recorded = (page) => page.evaluate(() => /** @type {any} */ (window).animations);
const checked = (page, property) => page.locator(`input[data-envelope="${property}"]:checked`);
const choose = (page, property, value) =>
  page.click(`label:has(> input[data-envelope="${property}"][value="${value}"])`);

for (const [editor, label] of [
  ['editor.html', 'Envelope: Sage. Liner: Leaves. Seal: Gold, Leaf.'],
  ['ro/editor.html', 'Plic: Salvie. Căptușeală: Frunze. Sigiliu: Auriu, Frunză.'],
]) {
  test(`${editor} shows the template's default envelope style`, async ({ page }) => {
    await page.goto(`${editor}?t=wedding`);
    await expect(page.locator('#envelopeStage')).toBeHidden();
    await editorStep(page, 'envelope');
    await expect(page.locator('#envelopeStage')).toBeVisible();
    const defaults = templateEnvelope(getTemplate('wedding'));
    for (const [property, value] of Object.entries(defaults)) {
      await expect(checked(page, property)).toHaveValue(value);
    }
    await expect(page.locator('#envelopePreview')).toHaveAttribute('aria-label', label);
  });
}

test('envelope choices cross-fade the envelope in 200ms and press the seal in 450ms', async ({ page }) => {
  await recordEnvelopeAnimations(page);
  await page.goto('editor.html?t=wedding');
  await page.fill('#title', 'Elena & Toma');
  await editorStep(page, 'envelope');
  await choose(page, 'liner', 'floral');
  await choose(page, 'color', 'rose');
  await choose(page, 'seal', 'burgundy');
  await choose(page, 'emblem', 'laurel');
  await expect(page.locator('#envelopePreview .envelope-art')).toHaveCount(1);
  await expect(page.locator('#envelopePreview')).toHaveAttribute(
    'aria-label',
    'Envelope: Rose. Liner: Flowers. Seal: Burgundy, Laurel.',
  );
  await expect(page.locator('#envelopePreview .envelope-art rect[fill="url(#env-liner-floral)"]')).toHaveCount(1);
  expect(await recorded(page)).toEqual([
    { target: 'envelope-art', duration: 200 },
    { target: 'envelope-art', duration: 200 },
    { target: 'envelope-seal', duration: 450 },
    { target: 'envelope-seal', duration: 450 },
  ]);
  // Typing initials picks the initials emblem; the field takes three characters at most.
  await page.fill('#sealInitials', 'E&T');
  await expect(checked(page, 'emblem')).toHaveValue('initial');
  await expect(page.locator('#envelopePreview')).toHaveAttribute(
    'aria-label',
    'Envelope: Rose. Liner: Flowers. Seal: Burgundy, Initials.',
  );
  await expect(page.locator('#envelopePreview .envelope-seal text').first()).toHaveText('E&T');
  await expect(page.locator('[data-envelope-art="initial"] text').first()).toHaveText('E&T');
  await page.locator('#sealInitials').pressSequentially('X');
  await expect(page.locator('#sealInitials')).toHaveValue('E&T');
  // A new event name leaves the initials as the host typed them.
  await editorStep(page, 'design');
  await page.fill('#title', 'Mara & Ion');
  await editorStep(page, 'envelope');
  await expect(page.locator('#envelopePreview .envelope-seal text').first()).toHaveText('E&T');
  // The sealed view shows the closed envelope with the same seal, and a second press opens it again.
  const toggle = page.getByRole('button', { name: 'Show sealed' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#envelopePreview .envelope-closed .envelope-seal text').first()).toHaveText('E&T');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#envelopePreview .envelope-closed')).toHaveCount(0);
});

test('under reduced motion envelope choices change the preview without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await recordEnvelopeAnimations(page);
  await page.goto('editor.html?t=wedding');
  await editorStep(page, 'envelope');
  await choose(page, 'color', 'forest');
  await choose(page, 'liner', 'dots');
  await choose(page, 'seal', 'bronze');
  await choose(page, 'emblem', 'heart');
  await expect(page.locator('#envelopePreview .envelope-art')).toHaveCount(1);
  await expect(page.locator('#envelopePreview .envelope-art rect[fill="url(#env-liner-dots)"]')).toHaveCount(1);
  expect(await recorded(page)).toEqual([]);
  expect(await page.locator('#envelopePreview').evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
});

test('a reload keeps the envelope style, and a republish keeps the published one', async ({ browser }) => {
  const { page, problems } = await newHost(browser);
  await page.goto('editor.html?t=birthday');
  await editorStep(page, 'envelope');
  await choose(page, 'color', 'blue');
  await choose(page, 'emblem', 'flower');
  await page.fill('#sealInitials', 'MT');
  await choose(page, 'emblem', 'flower');
  // The editor saves the draft 250ms after the last change.
  await expect
    .poll(() => page.evaluate(() => Object.values(localStorage).some((v) => v.includes('"emblem":"flower"'))))
    .toBe(true);
  await page.reload();
  await editorStep(page, 'envelope');
  await expect(checked(page, 'color')).toHaveValue('blue');
  await expect(checked(page, 'emblem')).toHaveValue('flower');
  await expect(page.locator('#sealInitials')).toHaveValue('MT');
  await editorStep(page, 'review');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
  const id = (await page.locator('#eventLink').inputValue()).split('/').pop();
  await editorStep(page, 'design');
  await page.fill('#title', 'Mia turns eight');
  await editorStep(page, 'review');
  await page.click('#publish');
  await expect(page.locator('#publishOutcome')).toBeVisible();
  const published = await (await page.request.get(`/api/events/${id}`)).json();
  expect([published.d.title, published.d.envelope]).toEqual([
    'Mia turns eight',
    { color: 'blue', emblem: 'flower', initials: 'MT' },
  ]);
  expect(problems).toEqual([]);
});
