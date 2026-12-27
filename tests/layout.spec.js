import { readFileSync } from 'node:fs';
import {
  accept,
  addItem,
  editorTab,
  expect,
  newBrowser,
  openGuest,
  openTracker,
  publish,
  signIn,
  test,
} from './browser-setup.js';

const CSS = ['site', 'studio', 'stationery', 'app']
  .map((name) => readFileSync(new URL(`../public/css/${name}.css`, import.meta.url), 'utf8'))
  .join('\n');
const BREAKPOINTS = [...CSS.matchAll(/\((max|min)-width:\s*(\d+)px\)/g)].flatMap(([, side, px]) =>
  side === 'max' ? [Number(px), Number(px) + 1] : [Number(px) - 1, Number(px)],
);

const PHONES_AND_TABLETS = [320, 375, 390, 402, 414, 430, 440, 744, 768, 820, 1024];

const DESKTOPS = [1280, 1440, 1920, 2560, 3840];
const WIDTHS = [...new Set([...BREAKPOINTS, ...PHONES_AND_TABLETS, ...DESKTOPS])].sort((a, b) => a - b);

const LANDSCAPES = [
  { width: 874, height: 402 },
  { width: 1133, height: 744 },
];
const VIEWPORTS = [...WIDTHS.map((width) => ({ width, height: 900 })), ...LANDSCAPES];
const onDevice = ({ width, height }) =>
  PHONES_AND_TABLETS.includes(width) || LANDSCAPES.some((l) => l.width === width && l.height === height);

const viewportsFor = (isMobile) => (isMobile ? VIEWPORTS.filter(onDevice) : VIEWPORTS);

const SLACK = 1;

function layoutProblems(slack) {
  const problems = [];
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const near = (a, b) => Math.abs(a - b) <= slack;
  const name = (el) => '#' + (el.id || el.querySelector('[id]')?.id || el.closest('[id]')?.id);

  if (document.documentElement.scrollWidth > innerWidth) {
    problems.push(`page is ${document.documentElement.scrollWidth}px wide`);
  }

  const holders = '.panel, .panelFoot, .settings-card, .account-card, .guestDetails, .project, #manageContent section';
  const fields = 'input:not([type="radio"], [type="checkbox"], [type="file"]), select, textarea, .btn';
  for (const holder of [...document.querySelectorAll(holders)].filter(visible)) {
    const box = holder.getBoundingClientRect();
    for (const control of [...holder.querySelectorAll(fields)].filter(visible)) {
      const rect = control.getBoundingClientRect();
      if (rect.left < box.left - slack || rect.right > box.right + slack) {
        problems.push(`${name(control)} leaves its ${holder.className || holder.tagName}`);
      }
    }
  }

  for (const row of [...document.querySelectorAll('.controls .row')].filter(visible)) {
    const boxes = [...row.querySelectorAll('input')]
      .filter(visible)
      .map((c) => c.getBoundingClientRect())
      .sort((a, b) => a.left - b.left);
    for (let i = 1; i < boxes.length; i += 1) {
      const [before, after] = [boxes[i - 1], boxes[i]];
      const stacked = after.top >= before.bottom - slack || before.top >= after.bottom - slack;
      if (stacked) continue;
      if (!near(after.top, before.top)) problems.push(`${name(row)} row fields differ in top`);
      if (after.left < before.right - slack) problems.push(`${name(row)} row fields overlap`);
    }
  }

  const coarse = matchMedia('(pointer: coarse)').matches;
  const controls =
    'a[href], button, summary, select, textarea, input:not([type="radio"], [type="checkbox"], [type="file"])';
  const found = [...document.querySelectorAll(controls)];
  for (const control of found.filter(visible)) {
    if (control.matches('p a, li a, .skip') || control.closest('.visually-hidden')) continue;

    const least = coarse ? 44 : 24;
    const minHeight = coarse && control.matches('.foot > div:not(:first-child) a') ? 30 : least;

    const area = getComputedStyle(control, '::after');
    const reaches = area.content !== 'none' && area.position === 'absolute';
    const rect = control.getBoundingClientRect();
    const width = Math.max(rect.width, reaches ? parseFloat(area.width) : 0);
    const height = Math.max(rect.height, reaches ? parseFloat(area.height) : 0);
    if (width < least - slack || height < minHeight - slack) {
      problems.push(
        `${name(control)} ${control.tagName}.${control.className} in .${control.parentElement.className} is ${Math.round(width)}x${Math.round(height)}px`,
      );
    }
  }
  return problems;
}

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
  await checkAllViewports(page, isMobile);
  await editorTab(page, 'design');
  await checkAllViewports(page, isMobile);
  await addItem(page, 'subEvents');
  await addItem(page, 'registry');
  await checkAllViewports(page, isMobile);
  await addItem(page, 'menu');
  await addItem(page, 'questions');
  await checkAllViewports(page, isMobile);
  await editorTab(page, 'envelope');
  await checkAllViewports(page, isMobile);
  await editorTab(page, 'share');
  await checkAllViewports(page, isMobile);
});

test.describe('color choices on a narrow touch screen', () => {
  test.use({ hasTouch: true, isMobile: true });

  const PALETTES = [
    { tab: 'design', key: 'accent', wrapsAt: [320] },
    { tab: 'envelope', key: 'color', wrapsAt: [320, 375, 390] },
    { tab: 'envelope', key: 'seal', wrapsAt: [320, 375, 390] },
  ];

  for (const width of [320, 375, 390]) {
    for (const { tab, key, wrapsAt } of PALETTES) {
      test(`at ${width}px each ${key} choice has its own 44px touch area and keyboard focus`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('editor.html?t=birthday');
        await editorTab(page, tab);
        const choices = page.locator(`.swatch[data-value^="${key}:"]`);
        const picked = page.locator(`.swatch[data-value^="${key}:"][aria-pressed="true"]`);
        const others = page.locator(`.swatch[aria-pressed="true"]:not([data-value^="${key}:"])`);
        const otherValues = () => others.evaluateAll((all) => all.map((el) => el.getAttribute('data-value')));
        const untouched = await otherValues();

        const centers = async () => {
          await choices.first().evaluate((el) => el.parentElement.scrollIntoView({ block: 'center' }));
          return choices.evaluateAll((all) =>
            all.map((el) => {
              const { left, top, width, height } = el.getBoundingClientRect();
              return { value: el.getAttribute('data-value'), x: left + width / 2, y: top + height / 2 };
            }),
          );
        };

        const layout = await centers();
        const missed = await page.evaluate(
          (points) =>
            points.flatMap(({ value, x, y }) =>
              [
                [-21, 0],
                [21, 0],
                [0, -21],
                [0, 21],
              ]
                .filter(([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.getAttribute('data-value') !== value)
                .map((offset) => `${value} at ${offset}`),
            ),
          layout,
        );
        expect(missed).toEqual([]);

        const below = layout.findIndex(({ y }) => y > layout[0].y + 1);
        expect(below > 0).toBe(wrapsAt.includes(width));
        for (const [index, dx, dy] of [
          [1, -20, 0],
          [0, 20, 0],
          [below > 0 ? below : 1, 0, -20],
          [0, 0, 20],
        ]) {
          const { value, x, y } = (await centers())[index];
          await page.touchscreen.tap(x + dx, y + dy);
          await expect(picked).toHaveCount(1);
          await expect(picked).toHaveAttribute('data-value', value);
          expect(await otherValues()).toEqual(untouched);
        }

        await expect(choices.first()).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(choices.nth(1)).toBeFocused();
        await expect(choices.nth(1)).toHaveCSS('outline-style', 'solid');
        await expect(picked).toHaveAttribute('data-value', layout[0].value);
        const overflow = await page.evaluate(() => {
          const controls = document.querySelector('.controls');
          return [document.documentElement.scrollWidth - innerWidth, controls.scrollWidth - controls.clientWidth];
        });
        expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
      });
    }
  }
});

test('the button below the editor panel never covers the focused field at any narrow viewport', async ({
  page,
  isMobile,
}) => {
  const failures = [];
  await page.goto('editor.html?t=birthday');
  await addItem(page, 'subEvents');
  for (const viewport of viewportsFor(isMobile).filter(({ width }) => width <= 960)) {
    await page.setViewportSize(viewport);
    for (const input of await page.locator('#form input').all()) {
      await input.focus();
      const covered = await input.evaluate(
        (el) =>
          new Promise((done) =>
            requestAnimationFrame(() => {
              const field = el.getBoundingClientRect();
              const foot = document.querySelector('.panelFoot').getBoundingClientRect();
              done(field.bottom > foot.top + 1 && field.top < foot.bottom ? el.id : '');
            }),
          ),
      );
      if (covered) failures.push(`${viewport.width}x${viewport.height}: ${covered}`);
    }
  }
  expect(failures).toEqual([]);
});
test('the landing page and the guest preview fit every viewport', async ({ page, isMobile }) => {
  await page.goto('/');
  await checkAllViewports(page, isMobile);
  await page.locator('.hero .cta [data-act="sample"]').click();
  await expect(page.locator('#modal .welcome')).toBeVisible();
  await checkAllViewports(page, isMobile);
});

test('the sample guest invitation fits every viewport', async ({ page, isMobile }) => {
  await page.goto('editor.html?view=1&sample=1');
  await page.removeLocatorHandler(page.locator('.guestPage .welcome'));
  await checkAllViewports(page, isMobile);

  await page.press('.welcome > .btn', 'Enter');
  await page.press('.skipOpening', 'Enter');
  await expect(page.locator('.guestDetails h1')).toBeVisible();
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
    'ro/despre.html',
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

  await publish(page, 'Zoe turns 30 and the whole street is invited to the garden party', {
    fields: { date: '2099-12-12' },
  });
  for (const path of ['my-invitations.html', 'ro/invitatiile-mele.html']) {
    await page.goto(path);
    await expect(page.locator('#myInvitationsList .project')).toHaveCount(1);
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
  await addItem(page, 'registry');
  await page.fill('#registry0-title', 'A registry title long enough to wrap on a phone screen');
  await page.fill('#registry0-url', 'https://shop.example/list');
  await editorTab(page, 'share');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toBeVisible();
  const manage = await page.locator('#trackerLink').getAttribute('href');
  await checkAllViewports(page, isMobile);
  const { page: guest } = await newBrowser(browser);
  await openGuest(guest, await page.locator('#eventLink').getAttribute('href'), 'openReply');
  await guest.fill('#guestName', 'Sam');
  await accept(guest);
  await guest.click('#sendReply');
  await expect(guest.locator('#replySaved')).toBeVisible();
  await expect(guest.getByRole('group', { name: 'Gift registry' })).toBeVisible();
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

const TEXT_PAGES = [
  '/',
  '/ro/',
  '/help.html',
  '/ro/ajutor.html',
  '/about.html',
  '/templates.html',
  '/occasions.html',
  '/wedding-invitations.html',
  '/invitation-wording.html',
  '/sign-in.html',
];

const TEXT_SETTINGS = {
  'a 200% root text size': 'html { font-size: 200% !important; }',
  'WCAG 1.4.12 text spacing': `
    * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
    p { margin-bottom: 2em !important; }
  `,
};

const applyTextSetting = (page, css) =>
  page.evaluate((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets = [sheet];
  }, css);

async function expectUsableHeader(page) {
  const { width } = page.viewportSize();
  const label = `${page.url()} at ${width}px`;
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect.soft(pageWidth, `${label} page width`).toBeLessThanOrEqual(width);
  const header = page.locator('header.site');
  const menu = header.locator('[data-act="menu"]');
  for (const control of [header.locator('.brand'), header.locator('[data-create]'), menu]) {
    await expect.soft(control, label).toBeInViewport({ ratio: 1 });
    const { x, width: controlWidth } = await control.boundingBox();
    expect.soft(x + controlWidth, `${label} right edge`).toBeLessThanOrEqual(width);
  }
  await menu.click();
  await expect(page.locator('#menu'), label).toBeVisible();
  await page.locator('#menu [data-act="close-menu"]').click();
}

for (const [setting, css] of Object.entries(TEXT_SETTINGS)) {
  for (const width of [320, 390]) {
    test(`public pages keep the header usable at ${width}px with ${setting}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of TEXT_PAGES) {
        await page.goto(path);
        await applyTextSetting(page, css);
        await expectUsableHeader(page);
      }
    });

    test(`the tracker keeps the header usable at ${width}px with ${setting}`, async ({ page }) => {
      await signIn(page);
      const { manage } = await publish(page, 'Alex turns 30');
      await page.setViewportSize({ width, height: 900 });
      for (const link of [manage, manage.replace('/manage.html', '/ro/manage.html')]) {
        await openTracker(page, link);
        await applyTextSetting(page, css);
        await expectUsableHeader(page);
      }
    });
  }
}

test('interface text on public pages and the tracker grows with the root text size', async ({ page }) => {
  const textSizes = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('body *')]
        .filter((el) => !el.closest('.suite, .sheet, svg, .visually-hidden') && el.getClientRects().length > 0)
        .filter((el) => [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim()))
        .map((el) => ({
          name: `${el.tagName}.${el.className} "${el.textContent.trim().slice(0, 30)}"`,
          size: parseFloat(getComputedStyle(el).fontSize),
        })),
    );
  const expectGrowth = async () => {
    const before = await textSizes();
    await applyTextSetting(page, TEXT_SETTINGS['a 200% root text size']);
    const after = await textSizes();
    expect(before.length).toBeGreaterThan(0);
    expect(after.map(({ name }) => name)).toEqual(before.map(({ name }) => name));
    const fixed = after.filter(({ size }, index) => size < before[index].size * 1.2).map(({ name }) => name);
    expect.soft(fixed, page.url()).toEqual([]);
  };
  await signIn(page);
  const { manage } = await publish(page, 'Alex turns 30');
  await page.setViewportSize({ width: 390, height: 900 });
  for (const path of TEXT_PAGES) {
    await page.goto(path);
    await expectGrowth();
  }
  await openTracker(page, manage);
  await expectGrowth();
});
