// Captures a local page or a published sample after its fonts load. A selector limits the PNG to the first match.
// Each run uses Chromium at 1280 by 720 and a local server with its own in-memory database.
// Run: pnpm shot <path> [<selector>] <file>, such as pnpm shot ro/ .gallery gallery.png
// Run: pnpm shot --sample <invitation|confirmation|tracker> [<selector>] <file>
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { openGuest, openTracker, publish, reply, signIn } from '../tests/browser-setup.js';
import { startServer } from './server.js';

const SAMPLES = ['invitation', 'confirmation', 'tracker'];
const USAGE = `Usage: pnpm shot <path> [<selector>] <file> | pnpm shot --sample <${SAMPLES.join('|')}> [<selector>] <file>`;

// Prints the message and exits with status 1, before the server starts.
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const args = process.argv.slice(2);
const sample = args[0] === '--sample';
if (sample) args.shift();
if (args.length < 2 || args.length > 3) fail(USAGE);
const [target, selector, file] = args.length === 3 ? args : [args[0], undefined, args[1]];
if (selector === '') fail(`The selector is empty. Leave it out to write the full page. ${USAGE}`);
if (sample && !SAMPLES.includes(target)) fail(`Unknown sample "${target}". ${USAGE}`);
// Git Bash rewrites an argument that starts with / into a Windows path under its install directory,
// which resolves to another origin. A path without the leading / resolves against the site root too.
if (!sample && new URL(target, 'http://localhost/').origin !== 'http://localhost') {
  fail(`${target} is not a path on the site. Write it without the leading /, such as editor.html or ro/.`);
}

// Opens the requested state. Guests use a separate browser context from the host who published the invitation.
async function openSample(browser, page, options) {
  await signIn(page, { baseURL: options.baseURL });
  const { invitation, manage } = await publish(page, 'Alex turns 30');
  if (target === 'tracker') {
    await openTracker(page, manage);
    return page;
  }
  const guest = await browser.newPage(options);
  await openGuest(guest, invitation, 'openReply');
  await guest.locator('.opening-skip').click();
  if (target === 'confirmation') await reply(guest, { name: 'Sam' });
  return guest;
}

// Captures the opened page or selected element. Resolves null once the file is written, or the reason it wrote none.
async function shoot(page) {
  // The expression runs in the page and resolves once its fonts have loaded.
  await page.evaluate('document.fonts.ready.then(() => true)');
  if (selector === undefined) {
    await page.screenshot({ path: file, fullPage: true });
    return null;
  }
  const element = page.locator(selector);
  if ((await element.count()) === 0) return `No element on ${target} matches ${selector}.`;
  await element.first().screenshot({ path: file });
  return null;
}

const server = await startServer({ port: 0, memory: true });
let browser;
try {
  browser = await chromium.launch();
  const options = { baseURL: server.url, viewport: { width: 1280, height: 720 } };
  let page = await browser.newPage(options);
  if (sample) {
    page = await openSample(browser, page, options);
  } else {
    const response = await page.goto(target);
    if (!response.ok()) throw new Error(`${target} answers with status ${response.status()}.`);
  }
  const problem = await shoot(page);
  if (problem) throw new Error(problem);
  console.log(`Wrote ${resolve(file)}`);
} catch (error) {
  console.error(`${error.message} No file was written.`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
