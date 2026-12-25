// Covers layout, focus, touch targets and overflow at supported viewports in Chromium and WebKit.
// WebKit emulates an iPhone, so it skips viewports that no iPhone or iPad has.
// Run: pnpm test:browser
import { readFileSync } from 'node:fs';
import { editorStep, expect, newBrowser, openGuest, openTracker, publish, signIn, test } from './browser-setup.js';

const CSS = readFileSync(new URL('../public/css/styles.css', import.meta.url), 'utf8');
const BREAKPOINTS = [...CSS.matchAll(/\((max|min)-width:\s*(\d+)px\)/g)].flatMap(([, side, px]) =>
  side === 'max' ? [Number(px), Number(px) + 1] : [Number(px) - 1, Number(px)],
);
// iPhone SE, iPhone 13 to 17, Plus and Max phones, iPad mini, iPad, iPad Air and iPad Pro.
const PHONES_AND_TABLETS = [320, 375, 390, 402, 414, 430, 440, 744, 768, 820, 1024];
// Laptops, desktops, 1440p and 4K.
const DESKTOPS = [1280, 1440, 1920, 2560, 3840];
const WIDTHS = [...new Set([...BREAKPOINTS, ...PHONES_AND_TABLETS, ...DESKTOPS])].sort((a, b) => a - b);
// Landscape phones and tablets, where the height is the short side.
const LANDSCAPES = [
  { width: 874, height: 402 },
  { width: 1133, height: 744 },
];
const VIEWPORTS = [...WIDTHS.map((width) => ({ width, height: 900 })), ...LANDSCAPES];
const onDevice = ({ width, height }) =>
  PHONES_AND_TABLETS.includes(width) || LANDSCAPES.some((l) => l.width === width && l.height === height);
// The viewports of a project: every one in Chromium, and the device ones where Playwright emulates a phone.
const viewportsFor = (isMobile) => (isMobile ? VIEWPORTS.filter(onDevice) : VIEWPORTS);
const NOT_A_DEVICE = 'no iPhone or iPad has this viewport';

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
async function checkAllViewports(page, isMobile) {
  const failures = [];
  for (const viewport of viewportsFor(isMobile)) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    for (const problem of await page.evaluate(layoutProblems, SLACK)) {
      failures.push(`${viewport.width}x${viewport.height}: ${problem}`);
    }
  }
  expect(failures).toEqual([]);
}

test('the editor keeps its grid at every viewport on every step', async ({ page, isMobile }) => {
  await page.goto('editor.html?t=birthday');
  await page.selectOption('#styleBlock', 'title');
  await page.selectOption('#styleSize', '2');
  await checkAllViewports(page, isMobile);
  await editorStep(page, 'details');
  await page.fill('#date', '2026-12-12');
  await page.fill('#time', '14:00');
  await page.click('#addRegistryLink');
  await checkAllViewports(page, isMobile);
  await editorStep(page, 'rsvp');
  await page.click('#addSubEvent');
  await page.click('#addMenuOption');
  await page.click('#addQuestion');
  await checkAllViewports(page, isMobile);
  await editorStep(page, 'review');
  await checkAllViewports(page, isMobile);
});
// Tabs from the page top through the form at each narrow viewport, where the Preview button floats. One test for each
// viewport, so the viewports spread across workers and CI shards.
for (const viewport of VIEWPORTS.filter(({ width }) => width <= 960)) {
  const at = `${viewport.width}x${viewport.height}`;
  // A group of one test, so the skip below applies to that test only.
  test.describe(() => {
    test.skip(({ isMobile }) => isMobile && !onDevice(viewport), NOT_A_DEVICE);

    test(`the Preview button never covers the focused control at ${at}`, async ({ page }) => {
      const failures = [];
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
                  done(
                    covered ? `#${focused.id || focused.getAttribute('name')} is under the Preview button` : 'inside',
                  );
                }),
              ),
            ),
        );
        if (state.startsWith('#')) failures.push(state);
      }
      expect(failures).toEqual([]);
    });
  });
}

test('the landing page, the guest view, the privacy page and the terms page fit every viewport', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await checkAllViewports(page, isMobile);
  await page.goto('editor.html?t=birthday');
  await page.goto(await page.locator('#previewGuest').getAttribute('href'));
  await checkAllViewports(page, isMobile);
  await page.goto('privacy.html');
  await checkAllViewports(page, isMobile);
  await page.goto('terms.html');
  await checkAllViewports(page, isMobile);
});

test('the sample guest invitation fits every viewport', async ({ page, isMobile }) => {
  await page.goto('editor.html?view=1&sample=1');
  await checkAllViewports(page, isMobile);
});

test('the English and Romanian template feeds and template previews fit every viewport', async ({ page, isMobile }) => {
  for (const path of [
    'templates.html',
    '/ro/modele.html',
    'template.html?t=wedding',
    '/ro/model.html?t=mot-foarfeca',
  ]) {
    await page.goto(path);
    await checkAllViewports(page, isMobile);
  }
});

test('the About, Help and ended pages and both guides fit every viewport', async ({ page, isMobile }) => {
  for (const path of [
    'about.html',
    'help.html',
    'ro/ajutor.html',
    'invitation-ended.html',
    'invitation-wording.html',
    'when-to-send-invitations.html',
  ]) {
    await page.goto(path);
    await checkAllViewports(page, isMobile);
  }
});

test('both directories and the six occasion suites fit every viewport', async ({ page, isMobile }) => {
  for (const path of [
    'occasions.html',
    'ro/ocazii.html',
    'wedding-invitations.html',
    'birthday-invitations.html',
    'baby-shower-invitations.html',
    'brunch-invitations.html',
    'graduation-invitations.html',
    'housewarming-invitations.html',
  ]) {
    await page.goto(path);
    await checkAllViewports(page, isMobile);
  }
});

test('the account pages fit every viewport', async ({ page, isMobile }) => {
  for (const path of [
    'sign-up.html',
    'sign-in.html',
    'verify-email.html',
    'ro/creare-cont.html',
    'reset-password.html',
    'ro/resetare-parola.html',
  ]) {
    await page.goto(path);
    await checkAllViewports(page, isMobile);
  }
});

test('the privacy and terms pages fit every viewport in both languages', async ({ page, isMobile }) => {
  for (const path of ['privacy.html', 'terms.html', 'ro/confidentialitate.html', 'ro/termeni.html']) {
    await page.goto(path);
    await checkAllViewports(page, isMobile);
  }
});

test('the account settings page fits every viewport in English and Romanian', async ({ page, isMobile }) => {
  await signIn(page, { email: `host-with-a-long-address-${Date.now()}@example.test` });
  for (const path of ['account-settings.html', 'ro/setari-cont.html']) {
    await page.goto(path);
    await expect(page.locator('#settingsCards')).toBeVisible();
    await checkAllViewports(page, isMobile);
  }
});

test('My invitations with a published invitation fits every viewport in English and Romanian', async ({
  page,
  isMobile,
}) => {
  await signIn(page);
  // The Upcoming tab lists it whatever the template's sample date is.
  await publish(page, 'Zoe turns 30 and the whole street is invited to the garden party', {
    fields: { date: '2099-12-12' },
  });
  for (const path of ['my-invitations.html', 'ro/invitatiile-mele.html']) {
    await page.goto(path);
    await expect(page.locator('#myInvitationsList .feed-card')).toHaveCount(1);
    await checkAllViewports(page, isMobile);
  }
});

test('the Romanian landing, editor, Botez and Moț occasion and two guide pages fit every viewport', async ({
  page,
  isMobile,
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
    await checkAllViewports(page, isMobile);
  }
});

test('the editor after publishing, the invitation with a saved reply and the management page fit every viewport', async ({
  page,
  browser,
  isMobile,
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
  await checkAllViewports(page, isMobile);
  const { page: guest } = await newBrowser(browser);
  await openGuest(guest, await page.locator('#eventLink').inputValue(), 'openReply');
  await guest.fill('#guestName', 'Sam');
  await guest.click('#sendReply');
  await expect(guest.locator('#replySaved')).toBeVisible();
  await expect(guest.locator('#registry')).toBeVisible();
  await checkAllViewports(guest, isMobile);
  await openTracker(page, manage);
  await expect(page.locator('#responseList li')).toHaveCount(1);
  await checkAllViewports(page, isMobile);
});

test.describe('a Romanian browser', () => {
  test.use({ locale: 'ro-RO' });

  test('sees the Romanian language banner fit every viewport on the landing, editor, occasion and privacy pages', async ({
    page,
    isMobile,
  }) => {
    for (const path of ['/', 'editor.html?t=birthday', 'wedding-invitations.html', 'privacy.html']) {
      await page.goto(path);
      await expect(page.locator('.lang-banner')).toBeVisible();
      await checkAllViewports(page, isMobile);
    }
  });
});
