import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { DEFAULT_TEMPLATE, TEMPLATES, linkPreviewPath } from '../public/js/templates.js';
import { startServer } from './server.js';

const server = await startServer({ port: 0, memory: true });
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });

  const capture = async (path, id, output) => {
    await page.goto(new URL(path, server.url).href, { waitUntil: 'load' });
    await page.locator(`#card[data-ready="${id}"]`).waitFor();

    await page.evaluate('document.fonts.ready.then(() => true)');
    const file = fileURLToPath(new URL(`../public/${output}`, import.meta.url));
    mkdirSync(dirname(file), { recursive: true });
    await page.locator('#card').screenshot({ path: file, animations: 'disabled', type: 'jpeg', quality: 85 });
    console.log(`Wrote ${file}`);
  };
  await capture('scripts/og-card.html', DEFAULT_TEMPLATE, 'og-image.jpg');
  await capture('scripts/og-card.html?lang=ro', DEFAULT_TEMPLATE, 'ro/og-image.jpg');
  for (const { id } of TEMPLATES) {
    await capture(`scripts/preview-card.html?t=${id}`, id, linkPreviewPath(id));
  }
} finally {
  await browser?.close();
  await server.close();
}
