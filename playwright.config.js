// Browser checks run against scripts/server.js with an in-memory database. It answers like production
// (tests/check-site.js), and every run starts with no invitations or replies. The port is the one browserCheckPort
// gives this checkout: the port that PORT_ENV names, 4321 in the main checkout and CI, and a port of its own,
// derived from the root path, in each linked worktree. Tests open paths, never a local origin, and lint enforces it.
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { browserCheckPort } from './scripts/browser-port.js';

const port = browserCheckPort(fileURLToPath(new URL('.', import.meta.url)));

// The environment variable that adds the WebKit project to a local run.
export const WEBKIT_ENV = 'BROWSER_CHECK_WEBKIT';

// The Playwright projects that a run under env includes: Chromium always, and WebKit when env sets CI or WEBKIT_ENV.
// Playwright's WebKit build links against Ubuntu's system libraries and fails to start on other distributions, so a
// local run leaves it to CI unless the developer asks for it.
// WebKit is Safari's engine, which sizes date, time and other native controls differently from Chromium.
// Linux WebKit resizes about ten times slower than Chromium, so a viewport sweep there exceeds the default
// 30-second timeout. WebKit runs the layout suite and every test tagged @webkit; grep matches the file name and the
// tags in each test's title path.
// WebKit spreads its tests over at most 4 workers.
export function projectsFor(env) {
  const chromium = { name: 'chromium', use: { ...devices['Desktop Chrome'] } };
  if (!env.CI && !env[WEBKIT_ENV]) return [chromium];
  const webkit = {
    name: 'webkit',
    grep: [/layout\.spec\.js/, /@webkit/],
    workers: 4,
    timeout: 120000,
    use: { ...devices['iPhone 15'] },
  };
  return [chromium, webkit];
}

export default defineConfig({
  testDir: 'tests',
  // Inside node_modules/, which every tool already ignores, so no ignore list in any commit has to name it.
  outputDir: 'node_modules/.cache/playwright',
  testMatch: '*.spec.js',
  forbidOnly: Boolean(process.env.CI),
  // Each test publishes its own invitations into the shared in-memory database, so tests of one file run on any worker
  // and CI splits them across shards one by one.
  fullyParallel: true,
  // In CI a failed test runs once more. A pass on that retry marks it flaky, and a flaky test still fails the run.
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: Boolean(process.env.CI),
  // The blob report keeps each test's duration; each CI shard uploads it as an artifact.
  reporter: process.env.CI ? [['github'], ['blob', { outputDir: 'node_modules/.cache/playwright-blob' }]] : 'list',
  use: { baseURL: `http://localhost:${port}/` },
  projects: projectsFor(process.env),
  // A port of its own and no reuse: another program on the port, such as another worktree's server, fails the run
  // instead of being tested in place of scripts/server.js. With no url, Playwright skips its own port probe, so
  // scripts/server.js refuses the port with a message that names PORT_ENV, and its start line with the port marks it
  // ready.
  webServer: {
    command: `node scripts/server.js --port ${port} --memory --daily-events 200 --sign-ups 1000`,
    wait: { stdout: new RegExp(`Petalpost at http://localhost:${port}/`) },
  },
});
