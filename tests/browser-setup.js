import { expect, test as base } from '@playwright/test';

export { expect };

export async function skipOpening(page) {
  await page.addLocatorHandler(page.locator('.guestPage .welcome'), async () => {
    await page.locator('.guestPage .welcome > .btn').press('Enter');

    const skip = page.locator('.guestPage .skipOpening');
    if (await skip.isVisible()) await skip.press('Enter');
  });
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await skipOpening(page);
    await use(page);
  },
});

export function watch(page) {
  const problems = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  return problems;
}

export async function newBrowser(browser, options = {}) {
  const page = await (await browser.newContext(options)).newPage();
  await skipOpening(page);
  return { page, problems: watch(page) };
}

export const PASSWORD = 'lilac envelope 42';
export const freshEmail = () => `host-${Date.now()}-${Math.floor(Math.random() * 1e9)}@example.test`;

export async function emailLink(page, address) {
  const { messages } = await (await page.request.get('/api/outbox')).json();
  return messages.findLast((m) => m.to === address).text.match(/https?:\/\/\S+/)[0];
}

export async function signIn(
  page,
  { email = freshEmail(), verify = true, signUp = true, baseURL = base.info().project.use.baseURL } = {},
) {
  const { origin } = new URL(baseURL);
  const post = async (path, data) => {
    const response = await page.request.post(path, { data, headers: { origin } });
    expect(response.status(), path).toBeLessThan(300);
    return response;
  };
  if (signUp) await post('/api/account/sign-up', { email, password: PASSWORD });
  if (signUp && verify) {
    const token = new URL(await emailLink(page, email)).hash.replace(/^#token=/, '');
    await post('/api/account/verify', { token });
  }
  const cookie = (await post('/api/account/sign-in', { email, password: PASSWORD })).headers()['set-cookie'];
  const session = cookie.split(';')[0];
  await page
    .context()
    .route('**/api/**', async (route) =>
      route.fulfill({ response: await route.fetch({ headers: { ...route.request().headers(), cookie: session } }) }),
    );
  return email;
}

export async function signInOnPage(page, email) {
  await page.goto('sign-in.html');
  await page.fill('#accountEmail', email);
  await page.fill('#accountPassword', PASSWORD);
  await page.locator('#accountForm button[type="submit"]').click();
}

export async function newHost(browser, options = {}) {
  const host = await newBrowser(browser, options);
  return { ...host, email: await signIn(host.page, { baseURL: options.baseURL }) };
}

export async function editorTab(page, tab) {
  const sheet = page.locator('dialog.shareSheet[open]');
  if (await sheet.count()) {
    if (tab === 'share') return;
    await sheet.locator('[data-act="close"]').click();
  }
  await page.click(tab === 'share' ? '.studioHead [data-act="share"]' : `.tabs [data-value="${tab}"]`);
}

export const addButton = (page, list) => page.locator(`[data-act="add"][data-value="${list}"]`);

export async function addItem(page, list) {
  await editorTab(page, ['subEvents', 'registry'].includes(list) ? 'details' : 'rsvp');
  await addButton(page, list).click();
}

export async function addSubEvent(page, { name, date, time, venue }) {
  await addItem(page, 'subEvents');
  const item = page.locator('#subEvents .sub').last();
  await item.locator('[data-key$=".name"]').fill(name);
  await item.locator('[data-key$=".date"]').fill(date);
  await item.locator('[data-key$=".time"]').fill(time);
  await item.locator('[data-key$=".venue"]').fill(venue);
}

const FIELD_TABS = { date: 'details', time: 'details', venue: 'details', address: 'details', deadline: 'rsvp' };

export async function publish(page, title, { lang = 'en', template = 'birthday', mode = '', fields = {} } = {}) {
  const prefix = lang === 'ro' ? 'ro/' : '';
  await page.goto(`${prefix}editor.html?t=${encodeURIComponent(template)}`);
  await page.fill('#title', title);
  for (const [id, value] of Object.entries(fields)) {
    await editorTab(page, FIELD_TABS[id] ?? 'text');
    await page.fill(`#${id}`, value);
  }
  if (mode === 'guestList') {
    await editorTab(page, 'rsvp');
    await page.check('#restricted');
  }
  await editorTab(page, 'share');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveAttribute('href', /\/e\/[A-Za-z0-9_-]{22}$/);
  return {
    invitation: await page.locator('#eventLink').getAttribute('href'),
    manage: await page.locator('#trackerLink').getAttribute('href'),
  };
}

export const recordAnimations = (page, selector) =>
  page.addInitScript((selector) => {
    const record = window;
    const animate = Element.prototype.animate;
    record.animations = [];
    Element.prototype.animate = function (keyframes, options) {
      const { duration, delay } = typeof options === 'number' ? { duration: options } : (options ?? {});
      if (this.matches(selector))
        record.animations.push({ id: this.id, keyframes, duration, ...(delay ? { delay } : {}) });
      return animate.call(this, keyframes, options);
    };
  }, selector);
export const recordedAnimations = (page) => page.evaluate(() => window.animations);

export const filterParties = (page, value) => page.locator(`#partyFilter label:has(input[value="${value}"])`).click();

export async function calendarFile(page) {
  await page.click('.calendar summary');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="calendar"]')]);
  return download;
}

const guestContent = { invitation: '#reportLink', openReply: '#rsvpForm', personalReply: '#personalReply' };

export async function openGuest(page, link, content = 'invitation') {
  await page.goto(link);
  await expect(page.locator(guestContent[content])).toBeVisible({ timeout: 15000 });
}

export async function openTracker(page, link) {
  await page.goto(link);
  await expect(page.locator('#manageContent')).toBeVisible();
  await expect(page.locator('#manageStatus')).toBeEmpty();
}

export const GUEST_HEADINGS = {
  en: {
    replyHeading: 'Will you be there?',
    thanks: 'Thank you for replying',
    pass: 'Your confirmation pass',
    wish: 'Leave a wish',
  },
  ro: {
    replyHeading: 'Vei participa?',
    thanks: 'Îți mulțumim pentru răspuns',
    pass: 'Confirmarea ta',
    wish: 'Lasă o urare',
  },
};

export async function expectGuestHeadings(view, title, sections) {
  await expect(view.getByRole('heading', { level: 1 })).toHaveText([title]);
  await expect(view.getByRole('heading', { level: 2 })).toHaveText(sections);
  await expect(view.getByRole('heading')).toHaveCount(sections.length + 1);
}

export const replyStatus = (form) => form.locator('#rsvpStatus, #personalReplyStatus');

export const accept = (page) =>
  page
    .locator('#rsvpForm, #personalReply')
    .filter({ visible: true })
    .locator('[name="attending"][value="yes"]')
    .check();

export async function manageParty(row) {
  const more = row.locator('.party-more');
  if (!(await more.evaluate((details) => details.open))) {
    await more.locator('summary').click();
  }
}

export async function reply(
  page,
  {
    name,
    attending = true,
    partySize = 1,
    note = '',
    heading = attending ? 'Thank you for replying' : 'Thank you for letting us know',
  },
) {
  if (await page.locator('#replySaved').isVisible()) await page.click('#changeReply');
  await expect(page.locator('#rsvpForm')).toBeVisible();
  await page.fill('#guestName', name);
  await page.check(`input[name="attending"][value="${attending ? 'yes' : 'no'}"]`);
  if (attending) await page.selectOption('#partySize', String(partySize));
  await page.fill('#guestNote', note);
  await page.click('#sendReply');
  const outcome = page.locator('#replySaved .outcome');
  await expect(outcome).toBeVisible();
  await expect(outcome).toHaveText(heading);
}
