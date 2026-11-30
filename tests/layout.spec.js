// Fails when, at any tested viewport in Chromium or WebKit, the landing, template feed, template preview, editor on
// each of its steps, guest, sample guest, invitation with registry links and a confirmation pass, management, privacy,
// terms, About, Help, ended, guide, occasion, account, account settings or My invitations page, or an English page
// showing the Romanian language banner, scrolls sideways, a form control leaves its panel, single-line inputs differ
// in height, fields sharing a row differ in top, height or overlap horizontally, the spacing between stacked fields is
// uneven, the floating Preview button leaves the panels' right edge, a control is smaller than its target size, or the
// Preview button covers a control that has keyboard focus. Target sizes: 44px where the primary pointer is touch,
// which is iOS's minimum, and 24px elsewhere, which is WCAG 2.2 Target Size (Minimum). Links inside a sentence are
// exempt, as WCAG allows. A stretched link is measured by the card it covers. The widths are both sides of every width
// breakpoint in css/styles.css plus common phone, tablet and desktop widths, so a new breakpoint is tested without
// editing this file.
// Run: pnpm test:browser
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { editorStep, publish, signIn } from './browser-setup.js';

const CSS = readFileSync(new URL('../public/css/styles.css', import.meta.url), 'utf8');
const BREAKPOINTS = [...CSS.matchAll(/\((max|min)-width:\s*(\d+)px\)/g)].flatMap(([, side, px]) =>
  side === 'max' ? [Number(px), Number(px) + 1] : [Number(px) - 1, Number(px)],
);
// iPhone SE, iPhone 13 to 17, Plus and Max phones, iPad mini, iPad, iPad Air, laptops, desktops, 1440p and 4K.
const DEVICES = [320, 375, 390, 402, 414, 430, 440, 744, 768, 820, 1024, 1280, 1440, 1920, 2560, 3840];
const WIDTHS = [...new Set([...BREAKPOINTS, ...DEVICES])].sort((a, b) => a - b);
// Landscape phones and tablets, where the height is the short side.
const VIEWPORTS = [
  ...WIDTHS.map((width) => ({ width, height: 900 })),
  { width: 874, height: 402 },
  { width: 1133, height: 744 },
];

// Sub-pixel rounding differs between engines; one CSS pixel is below what a reader sees.
const SLACK = 1;

// Returns one message per broken rule on the current page, empty when the layout holds.
function layoutProblems(slack) {
  const problems = [];
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const near = (a, b) => Math.abs(a - b) <= slack;
  const name = (el) => '#' + (el.id || el.querySelector('[id]')?.id || el.closest('[id]')?.id);

  if (document.documentElement.scrollWidth > innerWidth) {
    problems.push(`page is ${document.documentElement.scrollWidth}px wide`);
  }

  const panels = [...document.querySelectorAll('.panel')].filter(visible);
  for (const panel of panels) {
    const box = panel.getBoundingClientRect();
    const style = getComputedStyle(panel);
    const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    for (const control of [...panel.querySelectorAll('.input, .btn')].filter(visible)) {
      const rect = control.getBoundingClientRect();
      if (rect.left < left - slack || rect.right > right + slack) problems.push(`${name(control)} leaves its panel`);
    }

    // Stacked fields: the gap from the lowest bottom of one line of fields to the top of the next line is constant.
    const lines = [];
    for (const field of [...panel.querySelectorAll('.field')].filter(visible)) {
      const rect = field.getBoundingClientRect();
      const line = lines.find((l) => near(l.top, rect.top));
      if (line) line.bottom = Math.max(line.bottom, rect.bottom);
      else lines.push({ top: rect.top, bottom: rect.bottom, field });
    }
    lines.sort((a, b) => a.top - b.top);
    const gaps = lines.slice(1).map((line, i) => ({ gap: line.top - lines[i].bottom, field: line.field }));
    for (const { gap, field } of gaps) {
      if (!near(gap, gaps[0].gap))
        problems.push(`${name(field)} is ${gap}px below the field above, not ${gaps[0].gap}px`);
    }
  }

  const single = [...document.querySelectorAll('input.input')].filter(visible);
  for (const input of single) {
    const height = input.getBoundingClientRect().height;
    if (!near(height, single[0].getBoundingClientRect().height)) problems.push(`${name(input)} is ${height}px tall`);
  }

  for (const row of [...document.querySelectorAll('.field-row')].filter(visible)) {
    const boxes = [...row.querySelectorAll('.input')].map((c) => c.getBoundingClientRect());
    const [first, ...rest] = boxes;
    for (const c of rest) {
      if (!near(c.left, first.left) && !near(c.top, first.top))
        problems.push(`${name(row)} row controls differ in top`);
    }
    const byLeft = [...boxes].sort((a, b) => a.left - b.left);
    for (let i = 1; i < byLeft.length; i += 1) {
      if (near(byLeft[i].top, byLeft[i - 1].top) && byLeft[i].left < byLeft[i - 1].right - slack) {
        problems.push(`${name(row)} row controls overlap horizontally`);
      }
    }
  }

  const target = matchMedia('(pointer: coarse)').matches ? 44 : 24;
  const controls = 'a[href], button, .input, .range, .picker-item, .swatch, .filter, .pill, .btn';
  const found = /** @type {HTMLElement[]} */ ([...document.querySelectorAll(controls)]);
  for (const control of found.filter(visible)) {
    if (control.matches('p a, li a')) continue;
    // A stretched link's ::after covers its card, so the card is the target.
    const stretched = getComputedStyle(control, '::after').position === 'absolute';
    const rect = (stretched ? control.offsetParent : control).getBoundingClientRect();
    if (rect.width < target - slack || rect.height < target - slack) {
      problems.push(`${name(control)} ${control.tagName} is ${Math.round(rect.width)}x${Math.round(rect.height)}px`);
    }
  }

  const jump = document.querySelector('.jump-preview');
  if (jump && visible(jump) && panels.length) {
    const right = panels[0].getBoundingClientRect().right;
    const rect = jump.getBoundingClientRect();
    if (!near(rect.right, right)) problems.push(`Preview button ends at ${rect.right}px, panels at ${right}px`);
    if (rect.bottom > innerHeight) problems.push('Preview button is below the viewport');
  }
  return problems;
}

// Checks every viewport on one page and reports all failures together, so one run shows the whole breakage.
async function checkAllViewports(page) {
  const failures = [];
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    for (const problem of await page.evaluate(layoutProblems, SLACK)) {
      failures.push(`${viewport.width}x${viewport.height}: ${problem}`);
    }
  }
  expect(failures).toEqual([]);
}

test('the editor keeps its grid at every viewport on every step', async ({ page }) => {
  await page.goto('editor.html?t=birthday');
  await page.selectOption('#styleBlock', 'title');
  await page.selectOption('#styleSize', '2');
  await checkAllViewports(page);
  await editorStep(page, 'details');
  await page.fill('#date', '2026-12-12');
  await page.fill('#time', '14:00');
  await page.click('#addRegistryLink');
  await checkAllViewports(page);
  await editorStep(page, 'rsvp');
  await page.click('#addSubEvent');
  await page.click('#addMenuOption');
  await page.click('#addQuestion');
  await checkAllViewports(page);
  await editorStep(page, 'review');
  await checkAllViewports(page);
});
// Tabs from the page top through the form at each narrow viewport, where the Preview button floats.
test('the Preview button never covers the focused control', async ({ page }) => {
  // Triples the project timeout: Chromium takes about 27 seconds, and Linux WebKit with two workers about 3.5 minutes.
  test.slow();
  const failures = [];
  for (const viewport of VIEWPORTS.filter(({ width }) => width <= 960)) {
    await page.setViewportSize(viewport);
    await page.goto('editor.html?t=birthday');
    let state = 'before';
    for (let step = 0; step < 80 && state !== 'after'; step += 1) {
      await page.keyboard.press('Tab');
      // Two frames: the browser's focus scroll, then the editor's scroll above the button.
      state = await page.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                const focused = document.activeElement;
                if (!focused?.closest('#form')) return done(document.body.dataset.tabbed ? 'after' : 'before');
                document.body.dataset.tabbed = 'yes';
                // Hidden radios and the file input show through their label.
                const a = (focused.closest('label') ?? focused).getBoundingClientRect();
                const b = document.querySelector('.jump-preview').getBoundingClientRect();
                const covered = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
                done(covered ? `#${focused.id || focused.getAttribute('name')} is under the Preview button` : 'inside');
              }),
            ),
          ),
      );
      if (state.startsWith('#')) failures.push(`${viewport.width}x${viewport.height}: ${state}`);
    }
  }
  expect(failures).toEqual([]);
});

test('the landing page, the guest view, the privacy page and the terms page fit every viewport', async ({ page }) => {
  await page.goto('/');
  await checkAllViewports(page);
  await page.goto('editor.html?t=birthday');
  await page.goto(await page.locator('#previewGuest').getAttribute('href'));
  await checkAllViewports(page);
  await page.goto('privacy.html');
  await checkAllViewports(page);
  await page.goto('terms.html');
  await checkAllViewports(page);
});

test('the sample guest invitation fits every viewport', async ({ page }) => {
  await page.goto('editor.html?view=1&sample=1');
  await checkAllViewports(page);
});

test('the English and Romanian template feeds and template previews fit every viewport', async ({ page }) => {
  for (const path of [
    'templates.html',
    '/ro/modele.html',
    'template.html?t=wedding',
    '/ro/model.html?t=mot-foarfeca',
  ]) {
    await page.goto(path);
    await checkAllViewports(page);
  }
});

// One occasion page stands for all six, which scripts/pages.js builds from the same markup.
test('the About, Help and ended pages, both guides and an occasion page fit every viewport', async ({ page }) => {
  for (const path of [
    'about.html',
    'help.html',
    'ro/ajutor.html',
    'invitation-ended.html',
    'invitation-wording.html',
    'when-to-send-invitations.html',
    'wedding-invitations.html',
  ]) {
    await page.goto(path);
    await checkAllViewports(page);
  }
});

test('the account pages fit every viewport', async ({ page }) => {
  for (const path of [
    'sign-up.html',
    'sign-in.html',
    'verify-email.html',
    'ro/creare-cont.html',
    'reset-password.html',
    'ro/resetare-parola.html',
  ]) {
    await page.goto(path);
    await checkAllViewports(page);
  }
});

test('the account settings page fits every viewport in English and Romanian', async ({ page }) => {
  await signIn(page, { email: `host-with-a-long-address-${Date.now()}@example.test` });
  for (const path of ['account-settings.html', 'ro/setari-cont.html']) {
    await page.goto(path);
    await expect(page.locator('#settingsCards')).toBeVisible();
    await checkAllViewports(page);
  }
});

test('My invitations with a published invitation fits every viewport in English and Romanian', async ({ page }) => {
  await signIn(page);
  await publish(page, 'Zoe turns 30 and the whole street is invited to the garden party');
  for (const path of ['my-invitations.html', 'ro/invitatiile-mele.html']) {
    await page.goto(path);
    await expect(page.locator('#myInvitationsList .feed-card')).toHaveCount(1);
    await checkAllViewports(page);
  }
});

test('the Romanian landing, editor, Botez and Moț occasion and two guide pages fit every viewport', async ({
  page,
}) => {
  for (const path of [
    '/ro/',
    '/ro/editor.html?t=botez-porumbel',
    '/ro/invitatii-botez.html',
    '/ro/invitatii-mot.html',
    '/ro/text-invitatii.html',
    '/ro/invitatii-digitale-sau-tiparite.html',
  ]) {
    await page.goto(path);
    await checkAllViewports(page);
  }
});

test('the editor after publishing, the invitation with a saved reply and the management page fit every viewport', async ({
  page,
  browser,
}) => {
  await signIn(page);
  await page.goto('editor.html?t=birthday');
  await editorStep(page, 'details');
  await page.click('#addRegistryLink');
  await page.fill('#registry0-title', 'A registry title long enough to wrap on a phone screen');
  await page.fill('#registry0-url', 'https://shop.example/list');
  await editorStep(page, 'review');
  await page.click('#publish');
  await expect(page.locator('#published')).toBeVisible();
  const manage = await page.locator('#trackerLink').getAttribute('href');
  await checkAllViewports(page);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(await page.locator('#eventLink').inputValue());
  await guest.fill('#guestName', 'Sam');
  await guest.click('#sendReply');
  await expect(guest.locator('#replySaved')).toBeVisible();
  await expect(guest.locator('#registry')).toBeVisible();
  await checkAllViewports(guest);
  await page.goto(manage);
  await expect(page.locator('#responseList li')).toHaveCount(1);
  await checkAllViewports(page);
});

test.describe('a Romanian browser', () => {
  test.use({ locale: 'ro-RO' });

  test('sees the Romanian language banner fit every viewport on the landing, editor, occasion and privacy pages', async ({
    page,
  }) => {
    for (const path of ['/', 'editor.html?t=birthday', 'wedding-invitations.html', 'privacy.html']) {
      await page.goto(path);
      await expect(page.locator('.lang-banner')).toBeVisible();
      await checkAllViewports(page);
    }
  });
});
