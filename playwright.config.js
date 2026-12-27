import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { browserCheckPort } from './scripts/browser-port.js';

const port = browserCheckPort(fileURLToPath(new URL('.', import.meta.url)));

export const WEBKIT_ENV = 'BROWSER_CHECK_WEBKIT';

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

  outputDir: 'node_modules/.cache/playwright',
  testMatch: '*.spec.js',
  forbidOnly: Boolean(process.env.CI),

  fullyParallel: true,

  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: Boolean(process.env.CI),

  reporter: process.env.CI ? [['github'], ['blob', { outputDir: 'node_modules/.cache/playwright-blob' }]] : 'list',
  use: { baseURL: `http://localhost:${port}/` },
  projects: projectsFor(process.env),

  webServer: {
    command: `node scripts/server.js --port ${port} --memory --daily-events 200 --sign-ups 1000`,
    wait: { stdout: new RegExp(`Petalpost at http://localhost:${port}/`) },
  },
});
