// The shared setup of the API checks: server/api.js over a migrated in-memory PGlite database, the client the
// browser uses, and a published invitation. A check file imports what it needs, so a new route module's check file
// starts from the same setup.
// setup(db?, options?) gives {db, raw, client} over db, or else over one database that every caller in the process
// shares and that closes after the file's last test. Every id is random, and each setup call gets its own client
// IP, so tests on the shared database stay independent. client(ip?, lang?) talks to the API the way the browser
// does; raw(path, init) sends a hand-made request for input that the client never produces. Both send the API's own
// Origin unless init.headers sets one. client() with the setup's own IP is the host's browser: it sends the session
// cookie of a confirmed account that setup stores for it, so it publishes, and setup returns that cookie as
// hostCookie. A client with any other IP has no session. options go to createApi, with a capture outbox of
// server/mail.js as the mailer unless options set one; setup returns it as outbox. browser(ip?, lang?) is a client
// with its own cookie jar, as one browser has, and signedIn(api, options?) signs one up and in through the API.
import { after } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createClient } from '../public/js/api-client.js';
import { makeInviteData } from '../public/js/invite.js';
import assert from 'node:assert/strict';
import { newId, newSecret, partyLinkSecret, viewLinkSecret } from '../public/js/rsvp.js';
import { getTemplate } from '../public/js/templates.js';
import { SESSION_COOKIE } from '../server/accounts.js';
import { createApi } from '../server/api.js';
import { createOutbox } from '../server/mail.js';
import { migrate } from '../server/migrate.js';
import { hash } from '../server/routes/shared.js';

let shared;
after(async () => (await shared)?.close());

// A migrated in-memory database of its own; the caller closes it.
export async function openDatabase() {
  const db = new PGlite();
  await migrate(db);
  return db;
}

export const ORIGIN = 'http://petalpost.test';
export const PASSWORD = 'lilac envelope 42';

// Stores a confirmed account with a session that never expires, and gives the session's Cookie header. It skips the
// password hash that a sign-up through the API computes, which keeps each setup call fast.
async function hostSession(db) {
  const id = newId();
  const token = newSecret();
  await db.query(
    `insert into accounts (id, email, password_hash, verified_at, created_at, updated_at)
     values ($1, $2, 'none', now(), now(), now())`,
    [id, `host-${id}@example.test`.toLowerCase()],
  );
  await db.query(
    `insert into sessions (token_hash, account_id, created_at, expires_at) values ($1, $2, now(), 'infinity')`,
    [hash(token), id],
  );
  return `${SESSION_COOKIE}=${token}`;
}

export async function setup(db, options = {}) {
  db ??= await (shared ??= openDatabase());
  const outbox = options.mailer ?? createOutbox();
  const api = createApi(db, { ...options, mailer: outbox });
  const ownIp = newId();
  const hostCookie = await hostSession(db);
  const raw = (path, init = {}) =>
    api(new Request(new URL(path, ORIGIN), { ...init, headers: { origin: ORIGIN, ...init.headers } }));
  const client = (ip = ownIp, lang = 'en') =>
    createClient(
      (path, init = {}) =>
        raw(path, {
          ...init,
          headers: { ...init.headers, 'x-real-ip': ip, ...(ip === ownIp ? { cookie: hostCookie } : {}) },
        }),
      { lang },
    );
  // Keeps the cookies that responses set and sends them back, as a browser does.
  const browser = (ip = ownIp, lang = 'en') => {
    const jar = new Map();
    const fetchFn = async (path, init = {}) => {
      const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
      const response = await raw(path, {
        ...init,
        headers: { ...init.headers, 'x-real-ip': ip, ...(cookie ? { cookie } : {}) },
      });
      for (const line of response.headers.getSetCookie()) {
        const [pair, ...attributes] = line.split(';');
        const [name, value] = pair.split('=');
        if (value && !attributes.some((a) => a.trim() === 'Max-Age=0')) jar.set(name, value);
        else jar.delete(name);
      }
      return response;
    };
    return Object.assign(createClient(fetchFn, { lang }), { jar });
  };
  return { db, raw, client, browser, outbox, hostCookie };
}

// A browser that signed up with a fresh address, opened the verification link unless verify is false, and signed in.
export async function signedIn(api, { verify = true } = {}) {
  const email = `host-${newId()}@example.test`.toLowerCase();
  const browser = api.browser(newId());
  assert.equal((await browser.signUp(email, PASSWORD)).status, 202);
  if (verify) {
    const link = api.outbox.messages.findLast((m) => m.to === email).text.match(/https?:\/\/\S+/)[0];
    assert.equal((await browser.verifyEmail(new URL(link).hash.replace(/^#token=/, ''))).status, 200);
  }
  const result = await browser.signInAccount(email, PASSWORD);
  assert.equal(result.status, 200, result.message);
  return { email, browser };
}

// Fresh credentials for a host's invitation and for a guest's reply.
export const host = () => ({ id: newId(), secret: newSecret(), version: null });
export const guest = () => ({ id: newId(), secret: newSecret(), version: null });

export const party = {
  t: 'birthday',
  d: makeInviteData(getTemplate('birthday'), { title: 'Zoë turns 7', message: 'Café, a piñata and 🎂', photoY: 20 }),
};

// The party invitation published on the shared database; a separate browser, without the management secret, plays
// the guests.
export async function publishedEvent() {
  const { db, client, raw, hostCookie } = await setup();
  const cred = host();
  await client().publish(cred, party);
  return { db, client, raw, hostCookie, cred, guests: client(newId()) };
}

// Publishes a guest-list invitation and adds any requested parties, returning their personal and view credentials.
export async function guestListEvent({
  db = undefined,
  options = undefined,
  lang = 'en',
  template = 'birthday',
  overrides = {},
  parties = [],
} = {}) {
  const { db: activeDb, client, raw, hostCookie } = await setup(db, options);
  const tracker = client(undefined, lang);
  const guests = client(newId(), lang);
  const cred = host();
  const invite = {
    t: template,
    d: makeInviteData(
      getTemplate(template, lang),
      { title: 'Zoë turns 7', message: 'Café, a piñata and 🎂', mode: 'guestList', ...overrides },
      lang,
    ),
  };
  const created = await tracker.publish(cred, invite);
  if (created.ok) cred.version = created.data.version;
  const added = [];
  for (const entry of parties) {
    const spec = typeof entry === 'string' ? { name: entry, defaultSeats: 3 } : { defaultSeats: 3, ...entry };
    const id = newId();
    await tracker.addParty(cred, id, spec);
    const secret = await partyLinkSecret(cred.secret, id, 'personal');
    added.push({
      id,
      name: spec.name,
      personal: { id, secret, version: undefined },
      view: { id, secret: await viewLinkSecret(secret, id) },
    });
  }
  return { db: activeDb, client, raw, hostCookie, tracker, guests, cred, invite, parties: added };
}
