// The shared setup of the browser tests. playwright.config.js starts scripts/server.js with an in-memory database
// for the whole run, and a spec file imports these helpers, so a new spec file starts from the same setup.
import { expect } from '@playwright/test';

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

// Publishes from the selected editor. Fields are keyed by input id. Returns the invitation and management links.
export async function publish(page, title, { lang = 'en', template = 'birthday', mode = '', fields = {} } = {}) {
  const prefix = lang === 'ro' ? 'ro/' : '';
  await page.goto(`${prefix}editor.html?t=${encodeURIComponent(template)}`);
  if (mode) await page.check(`input[name="mode"][value="${mode}"]`);
  await page.fill('#title', title);
  for (const [id, value] of Object.entries(fields)) await page.fill(`#${id}`, value);
  await page.click('#publish');
  await expect(page.locator('#eventLink')).toHaveValue(/\/e\/[A-Za-z0-9_-]{22}$/);
  return {
    invitation: await page.locator('#eventLink').inputValue(),
    manage: await page.locator('#manageLink').inputValue(),
  };
}

const guestContent = { invitation: '#reportRow', openReply: '#rsvpForm', personalReply: '#personalReply' };

// Opens a published guest link and waits for the invitation or the selected reply form.
export async function openGuest(page, link, content = 'invitation') {
  await page.goto(link);
  await expect(page.locator(guestContent[content])).toBeVisible();
}

// Opens a valid tracker link and waits for all its sections to finish loading.
export async function openTracker(page, link) {
  await page.goto(link);
  await expect(page.locator('#manageContent')).toBeVisible();
  await expect(page.locator('#manageStatus')).toBeEmpty();
}

// The status line that reports the result of submitting a guest reply.
export const replyStatus = (form) => form.locator('#rsvpStatus, #personalReplyStatus');

// Submits an open reply and waits for its confirmation.
export async function reply(page, { name, attending = true, partySize = 1, note = '', heading = 'Reply sent' }) {
  await expect(page.locator('#rsvpForm')).toBeVisible();
  await page.fill('#guestName', name);
  await page.check(`input[name="attending"][value="${attending ? 'yes' : 'no'}"]`);
  if (attending) await page.fill('#partySize', String(partySize));
  await page.fill('#guestNote', note);
  await page.click('#sendReply');
  const outcome = page.locator('#replyOutcome');
  await expect(outcome).toBeVisible();
  await expect(outcome).toHaveText(heading);
}
