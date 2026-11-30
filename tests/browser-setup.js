// The shared setup of the browser tests. playwright.config.js starts scripts/server.js with an in-memory database
// for the whole run, and a spec file imports these helpers, so a new spec file starts from the same setup.
import { expect, test } from '@playwright/test';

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
export async function signIn(page, { email = freshEmail(), verify = true, signUp = true } = {}) {
  const { origin } = new URL(test.info().project.use.baseURL);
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
  return { ...host, email: await signIn(host.page) };
}

// Shows the editor step, as a host does with the step bar: design, details, rsvp or review.
export async function editorStep(page, step) {
  await page.click(`#steps [data-step="${step}"]`);
}

// Publishes a birthday invitation with the title and the other fields, keyed by input id, and returns the invitation
// link and the tracker link that the editor shows. Each field is filled on the step that holds it.
export async function publish(page, title, fields = {}) {
  await page.goto('editor.html?t=birthday');
  await page.fill('#title', title);
  for (const [id, value] of Object.entries(fields)) {
    const field = page.locator(`#${id}`);
    await editorStep(page, await field.evaluate((el) => el.closest('[data-step-panel]').dataset.stepPanel));
    await field.fill(value);
  }
  await editorStep(page, 'review');
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
  return {
    invitation: await page.locator('#eventLink').inputValue(),
    manage: await page.locator('#trackerLink').getAttribute('href'),
  };
}

// Records each Web Animations API call on an element that matches selector as {id, keyframes, duration, delay} in
// window.animations.
export const recordAnimations = (page, selector) =>
  page.addInitScript((selector) => {
    const record = /** @type {any} */ (window);
    const animate = Element.prototype.animate;
    record.animations = [];
    Element.prototype.animate = function (keyframes, options) {
      if (this.matches(selector))
        record.animations.push({
          id: this.id,
          keyframes,
          duration: /** @type {KeyframeAnimationOptions} */ (options).duration,
          delay: /** @type {KeyframeAnimationOptions} */ (options).delay ?? 0,
        });
      return animate.call(this, keyframes, options);
    };
  }, selector);
export const recordedAnimations = (page) => page.evaluate(() => /** @type {any} */ (window).animations);

// Picks the status chip of value, one of PARTY_FILTERS in guest-list.js, on the tracker's Guests tab. The chip's radio
// button is visually hidden, so the click goes to its label.
export const filterParties = (page, value) => page.locator(`#partyFilter label:has(input[value="${value}"])`).click();
