import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SITE = fileURLToPath(new URL('../public/', import.meta.url));

export function buildSite(outDir) {
  rmSync(outDir, { recursive: true, force: true });
  cpSync(SITE, outDir, { recursive: true });
}

if (import.meta.main) buildSite(fileURLToPath(new URL('../dist/', import.meta.url)));
