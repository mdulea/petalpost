import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { PGlite } from '@electric-sql/pglite';
import { createApi } from '../server/api.js';
import { createEventPage } from '../server/event-page.js';
import { createOutbox, OUTBOX_PATH } from '../server/mail.js';
import { migrate } from '../server/migrate.js';
import { PORT_ENV } from './browser-port.js';
import { SITE } from './build.js';

const root = fileURLToPath(new URL('..', import.meta.url));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const VERCEL = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));
const RULES = VERCEL.headers.map((rule) => ({ pattern: new RegExp(`^${rule.source}$`), headers: rule.headers }));
const REDIRECTS = VERCEL.redirects.map((rule) => ({ ...rule, pattern: new RegExp(`^${rule.source}$`) }));

const LOCAL_TOOLS = [
  'scripts/og-card.html',
  'scripts/og-card.js',
  'scripts/preview-card.html',
  'scripts/preview-card.js',
];

async function staticFile(pathname) {
  let path;
  try {
    path = decodeURIComponent(pathname.endsWith('/') ? `${pathname}index.html` : pathname);
  } catch {
    return null;
  }
  const segments = path.split(/[/\\]/).slice(1);
  if (segments.some((s) => s.startsWith('.'))) return null;
  const dir = LOCAL_TOOLS.includes(segments.join('/')) ? root : SITE;
  const file = join(dir, ...segments);
  if (!file.startsWith(dir.endsWith(sep) ? dir : dir + sep)) return null;
  const info = await stat(file).catch(() => null);
  return info?.isFile() ? file : null;
}

async function toRequest(req, url) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(key, value);
  }
  headers.set('x-real-ip', req.socket.remoteAddress ?? 'unknown');
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(await Array.fromAsync(req));
  return new Request(url, { method: req.method, headers, body });
}

export async function startServer({ port, memory = false, dailyEvents = undefined, signUpsPerDay = undefined }) {
  const db = memory ? new PGlite() : new PGlite(join(root, '.pglite'));
  await migrate(db);
  const outbox = createOutbox();
  const api = createApi(db, {
    mailer: outbox,
    ...(dailyEvents ? { dailyEvents } : {}),
    ...(signUpsPerDay ? { signUpsPerDay } : {}),
  });
  const eventPage = createEventPage(db);

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
    const headers = {};
    for (const rule of RULES.filter((r) => r.pattern.test(url.pathname))) {
      for (const { key, value } of rule.headers) headers[key] = value;
    }
    if (url.pathname === OUTBOX_PATH && req.method === 'GET') {
      res.writeHead(200, { ...headers, 'content-type': TYPES['.json'], 'cache-control': 'no-store' });
      res.end(JSON.stringify({ messages: outbox.messages }));
      return;
    }
    const isEventPage = url.pathname.startsWith('/e/') || url.pathname.startsWith('/ro/e/');
    if (url.pathname.startsWith('/api/') || isEventPage) {
      const handler = isEventPage ? eventPage : api;
      const response = await handler(await toRequest(req, url));
      response.headers.forEach((value, key) => {
        headers[key] = value;
      });
      res.writeHead(response.status, headers);
      res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
      return;
    }

    const redirect = REDIRECTS.find((r) => r.pattern.test(url.pathname));
    if (redirect) {
      res.writeHead(redirect.statusCode, { ...headers, location: redirect.destination + url.search });
      res.end();
      return;
    }
    const file = await staticFile(url.pathname);
    const status = file ? 200 : 404;
    const path = file ?? join(SITE, '404.html');
    headers['content-type'] = TYPES[extname(path)] ?? 'application/octet-stream';
    res.writeHead(status, headers);
    res.end(req.method === 'HEAD' ? undefined : await readFile(path));
  });

  try {
    await new Promise((done, fail) => {
      server.once('error', fail);
      server.listen(port, 'localhost', () => {
        server.off('error', fail);
        done(undefined);
      });
    });
  } catch (error) {
    await db.close();
    if (error.code !== 'EADDRINUSE') throw error;
    const message = `Another program uses port ${port}. Stop it, or set ${PORT_ENV} to run the browser checks on another port.`;
    throw Object.assign(new Error(message, { cause: error }), { code: 'EADDRINUSE' });
  }
  const address = server.address();
  if (typeof address === 'string') throw new Error('Expected TCP address');
  return {
    url: `http://localhost:${address.port}/`,
    async close() {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
      await db.close();
    },
  };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      port: { type: 'string' },
      memory: { type: 'boolean' },
      'daily-events': { type: 'string' },
      'sign-ups': { type: 'string' },
    },
  });
  const dailyEvents = values['daily-events'] ? Number(values['daily-events']) : undefined;
  const signUpsPerDay = values['sign-ups'] ? Number(values['sign-ups']) : undefined;
  try {
    const { url } = await startServer({
      port: Number(values.port ?? 3000),
      memory: values.memory,
      dailyEvents,
      signUpsPerDay,
    });
    console.log(`Petalpost at ${url}`);
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
