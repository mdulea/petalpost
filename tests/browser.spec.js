// Covers the public pages, editor, guest preview, localization and browser downloads.
// Run: pnpm test:browser
import { readFile } from 'node:fs/promises';
import { ROUTE_PAIRS, UI, canonicalPath } from '../public/js/i18n.js';
import { makeInviteData, shareLink } from '../public/js/invite.js';
import { getTemplate } from '../public/js/templates.js';
import { OCCASIONS } from '../scripts/occasions.js';
import { OCCASIONS_RO } from '../scripts/occasions-ro.js';
import {
  calendarFile,
  expect,
  newBrowser,
  newHost,
  openGuest,
  publish,
  skipOpening,
  test,
  watch,
} from './browser-setup.js';

// The occasion pages, guides and About page.
for (const path of [
  'birthday-invitations.html',
  'invitation-wording.html',
  'about.html',
  'ro/invitatii-botez.html',
  'ro/invitatii-cununie.html',
  'ro/invitatii-mot.html',
  'ro/text-invitatii.html',
  'ro/invitatii-digitale-sau-tiparite.html',
  'ro/despre.html',
]) {
  test(`${path} loads without errors and has the header and one main heading`, async ({ page }) => {
    const problems = watch(page);
    await page.goto(path);
    await expect(page.locator('header.site .brand')).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(1);
    expect(problems).toEqual([]);
  });
}

// Every page with a JSON-LD block: the home pages, every occasion page and the guides.
test('every page with structured data loads it without a Content-Security-Policy violation', async ({ page }) => {
  const problems = watch(page);
  const files = [
    ...ROUTE_PAIRS.filter((pair) => pair.key === 'home' || pair.guide).flatMap((pair) =>
      [pair.en, pair.ro].filter(Boolean),
    ),
    ...Object.values(OCCASIONS).map((o) => o.file),
    ...Object.values(OCCASIONS_RO).map((o) => o.file),
  ];
  for (const file of files) {
    await page.goto(canonicalPath(file));
    await expect(page.locator('script[type="application/ld+json"]'), file).toHaveCount(1);
  }
  expect(problems).toEqual([]);
});

test('an edit shows in the preview and survives a reload', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=wedding');
  await page.fill('#title', 'Ana and Luca');
  await expect(page.locator('.stagePaper canvas')).toHaveAttribute('aria-label', /^Ana and Luca,/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('petalpost:draft'))).toContain('Ana and Luca');
  await page.reload();
  await expect(page.locator('#title')).toHaveValue('Ana and Luca');
  expect(problems).toEqual([]);
});

// The link of an invite that holds its content after #d=, as hosts shared it before publishing existed.
const contentLink = (baseURL, fields, { lang = 'en', template = 'birthday' } = {}) =>
  shareLink(`${new URL(baseURL).origin}${lang === 'ro' ? '/ro' : ''}/editor.html`, {
    t: template,
    d: { ...makeInviteData(getTemplate(template, lang), undefined, lang), ...fields },
  });

test('a content link opens the invitation and its calendar file without a reply form', async ({ browser, baseURL }) => {
  const { page: guest, problems } = await newBrowser(browser);
  await guest.goto(contentLink(baseURL, { title: 'Zoe turns 30' }));
  await expect(guest.locator('.guestDetails h2')).toBeVisible();
  await expect(guest.locator('.guestDetails h2')).toHaveText('Zoe turns 30');
  await expect(guest.locator('.guestDetails')).toHaveClass(/eventOnly/);
  await expect(guest.locator('.guestBanner')).toHaveCount(0);
  await expect(guest.locator('#rsvpForm')).toBeHidden();
  const ics = await readFile(await (await calendarFile(guest)).path(), 'utf8');
  expect(ics).toContain('SUMMARY:Zoe turns 30');
  expect(ics).toContain('TRIGGER:-P1D');
  expect(ics).toContain('TRIGGER:-PT2H');
  expect(await guest.evaluate(() => localStorage.length)).toBe(0);
  expect(problems).toEqual([]);
});

// The content link of an invite on 12 December 2026 at 14:00 in Bucharest, 12:00 UTC, opened by a guest in Bucharest
// whose clock reads now. The guest's timers run only when the test moves the clock.
async function countdownGuest(browser, baseURL, lang, now, date = '2026-12-12') {
  const { page: guest } = await newBrowser(browser, { timezoneId: 'Europe/Bucharest', reducedMotion: 'reduce' });
  await guest.clock.install({ time: new Date(now) });
  await guest.goto(contentLink(baseURL, { title: 'Zoe turns 30', date, time: '14:00' }, { lang }));
  await expect(guest.locator('.guestDetails h2')).toBeVisible();
  return guest;
}
const HOUR = 60 * 60 * 1000;

for (const [lang, days, hours] of [
  ['en', 'Starts in 11 days', 'Starts in 3 hours'],
  ['ro', 'Începe peste 11 zile', 'Începe peste 3 ore'],
]) {
  test(`in ${lang}, the guest page counts down in days, then in hours on the last day, and hides at the start`, async ({
    browser,
    baseURL,
  }) => {
    const guest = await countdownGuest(browser, baseURL, lang, '2026-12-01T08:00:00Z');
    await expect(guest.locator('#countdown')).toHaveText(days);
    await guest.clock.fastForward(11 * 24 * HOUR + HOUR);
    await expect(guest.locator('#countdown')).toHaveText(hours);
    await guest.clock.fastForward(3 * HOUR);
    await expect(guest.locator('#countdown')).toBeHidden();
  });
}

test('the guest page of an invite without a date shows no countdown', async ({ browser, baseURL }) => {
  const guest = await countdownGuest(browser, baseURL, 'en', '2026-12-01T08:00:00Z', '');
  await expect(guest.locator('#countdown')).toBeHidden();
});

test('the sample link opens a client-only sample invitation whose reply records nothing', async ({ browser }) => {
  const { page, problems } = await newBrowser(browser);
  const apiRequests = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname.startsWith('/api/')) apiRequests.push(req.url());
  });
  await page.goto('/editor.html?view=1&sample=1');
  await expect(page.locator('.guestDetails h2')).toBeVisible();
  await expect(page.locator('.guestBanner')).toContainText(UI.en.guest.sampleNotice);
  await expect(page.locator('#reportLink')).toBeHidden();
  const title = await page.locator('.guestDetails h2').textContent();
  expect(await readFile(await (await calendarFile(page)).path(), 'utf8')).toContain(`SUMMARY:${title}`);

  const send = page.getByRole('button', { name: UI.en.guestCard.tryReply });
  await page.locator('#reply').getByRole('radio').first().check();
  await send.click();
  await expect(page.locator('#reply').getByRole('alert')).toHaveText('Enter your name.');
  await expect(page.locator('#reply').getByLabel('Your name')).toBeFocused();
  await page.locator('#reply').getByLabel('Your name').fill('Alex');
  await send.click();
  await expect(page.locator('.replyDone').filter({ visible: true })).toContainText(UI.en.guestCard.previewNote);
  expect(await page.evaluate(() => location.hash)).toBe('');
  expect(apiRequests).toEqual([]);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(problems).toEqual([]);
});

test('the guest page opens calendars and directions in new tabs and embeds no map', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?view=1&sample=1');
  await page.click('.calendar summary');
  const google = page.getByRole('link', { name: 'Google Calendar' });
  const outlook = page.getByRole('link', { name: 'Outlook' });
  const directions = page.getByRole('link', { name: 'Directions' });
  for (const link of [google, outlook, directions]) await expect(link).toHaveAttribute('target', '_blank');
  await expect(google).toHaveAttribute('href', /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&/);
  await expect(outlook).toHaveAttribute('href', /^https:\/\/outlook\.live\.com\/calendar\/0\/action\/compose\?/);
  await expect(directions).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  await expect(page.locator('iframe, embed, object')).toHaveCount(0);
  await page.locator('.guestDetails h2').click();
  await expect(google).toBeHidden();
  expect(problems).toEqual([]);
});

// The reply form of a new open invitation, in a guest's browser.
async function replyForm(browser, lang) {
  const host = await newHost(browser);
  const template = lang === 'ro' ? 'botez-porumbel' : 'birthday';
  const { invitation } = await publish(host.page, 'Zoe turns 30', { lang, template });
  const guest = await newBrowser(browser);
  await openGuest(guest.page, invitation, 'openReply');
  return guest;
}

// The counter of a full field.
const FULL = { en: UI.en.editor.charsLeft(0), ro: UI.ro.editor.charsLeft(0) };

// The reply form's invalid fields: each name in invalid has aria-invalid and its error as its description after any
// counter, and every other field has neither, only its counter. counts holds the counter text of each field name that
// shows one.
async function expectFieldErrors(page, invalid, counts = {}) {
  const fields = { '#guestName': 'name', '[role="radiogroup"]': 'attending', '#guestNote': 'note' };
  for (const [selector, field] of Object.entries(fields)) {
    const locator = page.locator(`#rsvpForm ${selector}`);
    if (field in invalid) {
      await expect(locator).toHaveAttribute('aria-invalid', 'true');
      await expect(locator).toHaveAccessibleDescription([counts[field], invalid[field]].filter(Boolean).join(' '));
      await expect(page.getByText(invalid[field], { exact: true })).toBeVisible();
    } else {
      await expect(locator).not.toHaveAttribute('aria-invalid');
      await expect(locator).toHaveAccessibleDescription(counts[field] ?? '');
    }
  }
}

// Unchecks both answers, the state of a new form.
const clearAnswer = (page) =>
  page.locator('#rsvpForm input[name="attending"]').evaluateAll((radios) => {
    for (const radio of /** @type {HTMLInputElement[]} */ (radios)) radio.checked = false;
  });

for (const [lang, name, attending, note, left] of [
  [
    'en',
    'Enter your name.',
    'Choose whether you will attend.',
    'Use at most 300 characters.',
    UI.en.editor.charsLeft(0),
  ],
  [
    'ro',
    'Scrie-ți numele.',
    'Alege dacă participi.',
    'Folosește cel mult 300 de caractere.',
    UI.ro.editor.charsLeft(0),
  ],
]) {
  test(
    `in ${lang}, an invalid reply shows an error under each invalid field, focuses the first and clears each fixed one`,
    { tag: '@webkit' },
    async ({ browser }) => {
      const { page, problems } = await replyForm(browser, lang);
      const tooLong = 'x'.repeat(301);
      await clearAnswer(page);
      await page.fill('#guestNote', tooLong);
      // The seats leave the form with the answer, which moves the button.
      await page.locator('#guestNote').blur();
      await expect(page.locator('#partySize')).toBeHidden();
      await page.click('#sendReply');
      await expectFieldErrors(page, { name, attending, note }, { note: left });
      await expect(page.locator('#guestName')).toBeFocused();
      await expect(page.locator('#rsvpStatus')).toBeEmpty();

      await page.fill('#guestName', 'Alex');
      await page.click('#sendReply');
      await expectFieldErrors(page, { attending, note }, { note: left });
      await expect(page.locator('#rsvpForm input[name="attending"]').first()).toBeFocused();

      await page.check('#rsvpForm input[name="attending"][value="yes"]');
      await page.click('#sendReply');
      await expectFieldErrors(page, { note }, { note: left });
      await expect(page.locator('#guestNote')).toBeFocused();

      // A tab pasted from a spreadsheet becomes a space instead of an error that names the length.
      await page.fill('#guestNote', 'Vegan\tno nuts');
      await page.click('#sendReply');
      await expect(page.locator('#replySaved')).toBeVisible();
      await page.click('#changeReply');
      await expectFieldErrors(page, {});
      expect(problems).toEqual([]);
    },
  );
}

test('a reply that was not sent survives a reload, and a sent one leaves no draft', async ({ browser }) => {
  const { page, problems } = await replyForm(browser, 'en');
  const drafts = () =>
    page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('petalpost-reply')));
  // A new form holds no answer, so nobody accepts by accident.
  await expect(page.locator('#rsvpForm').getByRole('radio', { checked: true })).toHaveCount(0);
  await page.fill('#guestName', 'Alex');
  await page.check('#rsvpForm input[name="attending"][value="yes"]');
  await page.selectOption('#partySize', '3');
  await page.fill('#guestNote', 'Two of us are vegan');
  await page.reload();
  await expect(page.locator('#guestName')).toHaveValue('Alex');
  await expect(page.locator('#rsvpForm input[name="attending"][value="yes"]')).toBeChecked();
  await expect(page.locator('#partySize')).toHaveValue('3');
  await expect(page.locator('#guestNote')).toHaveValue('Two of us are vegan');
  await expect(page.locator('#rsvpStatus')).toHaveText(UI.en.guest.draftKept);
  await page.click('#sendReply');
  await expect(page.locator('#replySaved')).toBeVisible();
  expect(await drafts()).toEqual([]);
  expect(problems).toEqual([]);
});

// The counter of a limited field: hidden with an empty live region up to 80% of the limit, then the text left as the
// field's description, and in the live region only at the limit.
async function expectCounter(page, field, length, text, { announced = false } = {}) {
  await page.fill(field, 'x'.repeat(length));
  const counter = page.locator(`${field} + .counter`);
  if (text) await expect(counter).toHaveText(text);
  else await expect(counter).toBeHidden();
  await expect(page.locator(field)).toHaveAccessibleDescription(text);
  await expect(page.locator('#limitAlert')).toHaveText(announced ? text : '');
}

test('a limited editor field counts the characters left above 80% of its limit', async ({ page }) => {
  const problems = watch(page);
  await page.goto('editor.html?t=birthday');
  await expectCounter(page, '#title', 64, '');
  await expectCounter(page, '#title', 65, '15 left');
  await expectCounter(page, '#title', 80, FULL.en, { announced: true });
  await expectCounter(page, '#title', 79, '1 left');
  await expect(page.locator('#date + .counter')).toHaveCount(0);
  await expect(page.locator('#time + .counter')).toHaveCount(0);
  const savedTitle = 'y'.repeat(77);
  await page.fill('#title', savedTitle);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('petalpost:draft'))).toContain(savedTitle);
  await page.goto('editor.html');
  await expect(page.locator('#title + .counter')).toHaveText('3 left');
  expect(problems).toEqual([]);
});

test('the guest name and note count the characters left in English and Romanian', async ({ browser }) => {
  const { page } = await replyForm(browser, 'en');
  await expectCounter(page, '#guestName', 64, '');
  await expectCounter(page, '#guestName', 65, '15 left');
  await expectCounter(page, '#guestName', 80, FULL.en, { announced: true });
  await expectCounter(page, '#guestNote', 240, '');
  await expectCounter(page, '#guestNote', 241, '59 left');
  await expectCounter(page, '#guestNote', 300, FULL.en, { announced: true });
  // The note counts code points, as the server does, so 250 emoji leave 50 although they take 500 UTF-16 units.
  await page.fill('#guestNote', '🎂'.repeat(250));
  await expect(page.locator('#guestNote + .counter')).toHaveText('50 left');
  // Text past the limit stays in the field, the counter stops at 0, and only the arrival at the limit announces.
  await expectCounter(page, '#guestNote', 300, FULL.en, { announced: true });
  await page.locator('#guestNote').pressSequentially('xy');
  await expect(page.locator('#guestNote')).toHaveValue('x'.repeat(300) + 'xy');
  await expect(page.locator('#guestNote + .counter')).toHaveText(FULL.en);
  await expect(page.locator('#limitAlert')).toHaveText('');

  const { page: romanian } = await replyForm(browser, 'ro');
  await expectCounter(romanian, '#guestName', 70, 'Mai rămân 10');
  await expectCounter(romanian, '#guestName', 79, 'Mai rămâne 1');
  await expectCounter(romanian, '#guestName', 80, FULL.ro, { announced: true });
  await expectCounter(romanian, '#guestNote', 299, 'Mai rămâne 1');
  await romanian.goto('ro/editor.html?t=birthday');
  await expectCounter(romanian, '#message', 100, 'Mai rămân 10');
});

test('the link preview generator draws its card in English and Romanian', async ({ page }) => {
  const problems = watch(page);
  await page.goto('scripts/og-card.html');
  await expect(page.locator('#card canvas')).toHaveCount(1);
  const english = await page.locator('#card h1').innerText();
  await page.goto('scripts/og-card.html?lang=ro');
  await expect(page.locator('#card canvas')).toHaveCount(1);
  await expect(page.locator('#card h1')).not.toHaveText(english);
  expect(problems).toEqual([]);
});

test('the page of a Romanian design shows it and opens it in the editor', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/ro/model.html?t=mot-foarfeca');
  await expect(page.locator('h1')).toHaveText('Foarfecă și șuviță');
  await expect(page.locator('#templateDetail .kind')).toHaveText('Moț');
  await expect(page.locator('#templateDetail canvas')).toHaveAttribute('aria-label', /^Moțul Sofiei/);
  await expect(page.locator('main')).not.toContainText(/lei|preț|hârtie|mostră|tipăr/i);
  await page.click('#templateDetail a.btn');
  await expect(page).toHaveURL(/\/ro\/editor\.html\?t=mot-foarfeca$/);
  await expect(page.locator('#title')).toHaveValue('Moțul Sofiei');
  expect(problems).toEqual([]);
});

test('the Moț occasion page gallery shows the four Moț templates', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/ro/invitatii-mot.html');
  await expect(page.locator('.gallery .design h2, .gallery .design h3')).toHaveText([
    'Foarfecă și șuviță',
    'Tava cu obiecte',
    'Turta',
    'Primul an',
  ]);
  expect(problems).toEqual([]);
});

test('the Romanian editor uses Romanian samples, 24-hour times and isolated draft storage', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/ro/editor.html?t=botez-porumbel');
  await expect(page.locator('.stagePaper canvas')).toHaveAttribute('aria-label', /^Botezul lui Matei,.*11:00/);
  await page.fill('#title', 'Botezul lui Ștefan');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('petalpost:ro:draft')))
    .toContain('Botezul lui Ștefan');
  expect(await page.evaluate(() => localStorage.getItem('petalpost:draft'))).toBeNull();
  await page.reload();
  await expect(page.locator('#title')).toHaveValue('Botezul lui Ștefan');
  expect(problems).toEqual([]);
});

// Paired English pages and the Romanian page each banner link opens.
const PAIRED = [
  ['/', '/ro/'],
  ['/editor.html?t=wedding', '/ro/editor.html'],
  ['/wedding-invitations.html', '/ro/invitatii-nunta.html'],
  ['/privacy.html', '/ro/confidentialitate.html'],
  ['/terms.html', '/ro/termeni.html'],
];
const BANNER_TEXT = 'Această pagină este disponibilă și în română.';

// The canonical and alternate links of the page head, which the banner must leave as the server sent them.
const headLinks = (page) =>
  page.$$eval('link[rel="canonical"], link[rel="alternate"]', (links) => links.map((l) => l.outerHTML));

test.describe('a Romanian browser', () => {
  test.use({ locale: 'ro-RO' });

  for (const [path, target] of PAIRED) {
    test(`sees the Romanian banner on ${path} and its link opens ${target}`, async ({ page, context, browser }) => {
      const problems = watch(page);
      const origins = new Set();
      page.on('request', (req) => origins.add(new URL(req.url()).origin));
      await page.goto(path);
      const banner = page.locator('.lang-banner');
      await expect(banner).toHaveText(new RegExp(BANNER_TEXT));
      await expect(banner).toHaveAttribute('lang', 'ro');
      expect(page.url()).toContain(path);

      const english = await (await browser.newContext({ locale: 'en-US' })).newPage();
      await skipOpening(english);
      await english.goto(path);
      expect(await headLinks(page)).toEqual(await headLinks(english));

      await banner.getByRole('link', { name: 'Deschide în română' }).click();
      await expect(page).toHaveURL(new URL(target, page.url()).href);
      await expect(page.locator('.lang-banner')).toHaveCount(0);
      expect(await context.cookies()).toEqual([]);
      expect([...origins]).toEqual([new URL(page.url()).origin]);
      expect(problems).toEqual([]);
    });
  }

  for (const path of ['/manage.html', '/missing-page']) {
    test(`sees no banner on ${path}, which has no Romanian pair`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('header.site')).toBeVisible();
      await expect(page.locator('.lang-banner')).toHaveCount(0);
    });
  }

  test('keeps the banner closed after a reload and on another English page', async ({ page }) => {
    const problems = watch(page);
    await page.goto('/wedding-invitations.html');
    await page.getByRole('button', { name: 'Închide' }).click();
    await expect(page.locator('.lang-banner')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('header.site')).toBeVisible();
    await expect(page.locator('.lang-banner')).toHaveCount(0);
    await page.goto('/');
    await expect(page.locator('.heroImage')).toBeVisible();
    await expect(page.locator('.lang-banner')).toHaveCount(0);
    expect(problems).toEqual([]);
  });

  test('closes the banner for the current page when storage is blocked', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Storage is blocked', 'SecurityError');
        },
      }),
    );
    const problems = watch(page);
    await page.goto('/editor.html?t=wedding');
    await page.getByRole('button', { name: 'Închide' }).click();
    await expect(page.locator('.lang-banner')).toHaveCount(0);
    await page.fill('#title', 'Ana and Luca');
    await expect(page.locator('.stagePaper canvas')).toHaveAttribute('aria-label', /^Ana and Luca,/);
    await page.reload();
    await expect(page.locator('.lang-banner')).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test('an English browser sees no Romanian banner on a paired English page', async ({ browser }) => {
  const page = await (await browser.newContext({ locale: 'en-US' })).newPage();
  await skipOpening(page);
  for (const [path] of PAIRED) {
    await page.goto(path);
    await expect(page.locator('header.site, main.studio')).toBeVisible();
    await expect(page.locator('.lang-banner')).toHaveCount(0);
  }
});
