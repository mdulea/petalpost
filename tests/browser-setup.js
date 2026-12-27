// The shared setup of the browser tests. playwright.config.js starts scripts/server.js with an in-memory database
// for the whole run, and a spec file imports these helpers, so a new spec file starts from the same setup. A spec file
// that is not about the envelope opening imports test from here, so its pages skip the opening as a guest may.
import { expect, test as base } from '@playwright/test';

export { expect };

// Opens the envelope of a published invitation whenever it covers the page as the test is about to act on the page,
// and skips its animation with the button a guest has. It presses the buttons with the keyboard, because a click waits
// for frames in which the button stays still, and WebKit without a graphics card draws only a few frames a second here.
export async function skipOpening(page) {
  await page.addLocatorHandler(page.locator('.guestPage .welcome'), async () => {
    await page.locator('.guestPage .welcome > .btn').press('Enter');
    // Under reduced motion the page shows at once.
    const skip = page.locator('.guestPage .skipOpening');
    if (await skip.isVisible()) await skip.press('Enter');
  });
}

// Playwright's test, whose page skips the envelope opening.
export const test = base.extend({
  page: async ({ page }, use) => {
    await skipOpening(page);
    await use(page);
  },
});

// Policy violations and uncaught errors. The Vercel analytics script only exists in production, so its 404 is not one.
export function watch(page) {
  const problems = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  return problems;
}

// A page in a browser context of its own, as on another device. options are Playwright context options.
export async function newBrowser(browser, options = {}) {
  const page = await (await browser.newContext(options)).newPage();
  await skipOpening(page);
  return { page, problems: watch(page) };
}

export const PASSWORD = 'lilac envelope 42';
export const freshEmail = () => `host-${Date.now()}-${Math.floor(Math.random() * 1e9)}@example.test`;

// The link in the latest email to address, which the local server's capture outbox recorded.
export async function emailLink(page, address) {
  const { messages } = await (await page.request.get('/api/outbox')).json();
  return messages.findLast((m) => m.to === address).text.match(/https?:\/\/\S+/)[0];
}

// Signs the page's browser context up with a fresh address, confirms it unless verify is false and signs in, through
// the API, as a host who did so on the account pages earlier. With signUp false, it only signs in to the confirmed
// account of email, as the same host in another browser. Returns the address.
// WebKit keeps no Secure cookie on http://localhost, so the context sends every /api request with the session cookie
// through Playwright.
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

// Signs in with email on the sign-in page, as a host does, which marks the browser as signed in.
export async function signInOnPage(page, email) {
  await page.goto('sign-in.html');
  await page.fill('#accountEmail', email);
  await page.fill('#accountPassword', PASSWORD);
  await page.locator('#accountForm button[type="submit"]').click();
}

// A browser of its own, as newBrowser gives, whose host is signed in to a confirmed account of their own, with the
// account's email address.
export async function newHost(browser, options = {}) {
  const host = await newBrowser(browser, options);
  return { ...host, email: await signIn(host.page, { baseURL: options.baseURL }) };
}

// Shows the editor tab: text, design, details, rsvp, envelope or share.
export async function editorTab(page, tab) {
  // The Share sheet covers the tabs.
  const sheet = page.locator('dialog.shareSheet[open]');
  if (await sheet.count()) {
    if (tab === 'share') return;
    await sheet.locator('[data-act="close"]').click();
  }
  await page.click(tab === 'share' ? '.studioHead [data-act="share"]' : `.tabs [data-value="${tab}"]`);
}

// The button that adds an item to one of the lists subEvents, registry, menu and questions. A full list has none.
export const addButton = (page, list) => page.locator(`[data-act="add"][data-value="${list}"]`);

// Opens the tab of the list and adds an item to it.
export async function addItem(page, list) {
  await editorTab(page, ['subEvents', 'registry'].includes(list) ? 'details' : 'rsvp');
  await addButton(page, list).click();
}

// The tab that holds each editor field, by input id.
const FIELD_TABS = { date: 'details', time: 'details', venue: 'details', address: 'details', deadline: 'rsvp' };

// Publishes from the selected editor. Fields are keyed by input id. Returns the invitation and management links.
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

// Records each Web Animations API call on an element that matches selector as {id, keyframes, duration} in
// window.animations, with delay added for an animation that starts after a delay.
export const recordAnimations = (page, selector) =>
  page.addInitScript((selector) => {
    const record = /** @type {any} */ (window);
    const animate = Element.prototype.animate;
    record.animations = [];
    Element.prototype.animate = function (keyframes, options) {
      const { duration, delay } = /** @type {KeyframeAnimationOptions} */ (options);
      if (this.matches(selector))
        record.animations.push({ id: this.id, keyframes, duration, ...(delay ? { delay } : {}) });
      return animate.call(this, keyframes, options);
    };
  }, selector);
export const recordedAnimations = (page) => page.evaluate(() => /** @type {any} */ (window).animations);

// Picks the status chip of value, one of PARTY_FILTERS in guest-list.js, on the tracker's Guests tab. The chip's radio
// button is visually hidden, so the click goes to its label.
export const filterParties = (page, value) => page.locator(`#partyFilter label:has(input[value="${value}"])`).click();

// Saves the invitation's calendar file from the guest page's "Add to calendar" menu and gives the download.
export async function calendarFile(page) {
  await page.click('.calendar summary');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="calendar"]')]);
  return download;
}

const guestContent = { invitation: '#reportLink', openReply: '#rsvpForm', personalReply: '#personalReply' };

// Opens a published guest link and waits for the invitation or the selected reply form.
// WebKit without a graphics card takes about 4 seconds to draw the first envelope on 4 cores, close to the default
// timeout of 5 seconds.
export async function openGuest(page, link, content = 'invitation') {
  await page.goto(link);
  await expect(page.locator(guestContent[content])).toBeVisible({ timeout: 15000 });
}

// Opens a valid tracker link and waits for all its sections to finish loading.
export async function openTracker(page, link) {
  await page.goto(link);
  await expect(page.locator('#manageContent')).toBeVisible();
  await expect(page.locator('#manageStatus')).toBeEmpty();
}

// The status line that reports the result of submitting a guest reply.
export const replyStatus = (form) => form.locator('#rsvpStatus, #personalReplyStatus');

// Answers yes in the reply form of the page, which starts without an answer.
export const accept = (page) =>
  page
    .locator('#rsvpForm, #personalReply')
    .filter({ visible: true })
    .locator('[name="attending"][value="yes"]')
    .check();

// Opens the further actions of a party's row in the tracker. They stay open until the page reloads.
export async function manageParty(row) {
  const more = row.locator('.party-more');
  if (!(await more.evaluate((details) => /** @type {HTMLDetailsElement} */ (details).open))) {
    await more.locator('summary').click();
  }
}

// Submits an open reply, or a change of the saved one, and waits for its confirmation.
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
