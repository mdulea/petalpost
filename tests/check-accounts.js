// Fails when sign-up, email verification, sign-in, sign-out or their limits break. Checks: a sign-up emails a plain
// text verification link that states its hour, and the link verifies the account once, expires after 1 hour, and is
// stored only as a hash; a new link replaces the earlier one, and asking for one needs a session, an unverified
// account and stays under its daily limit; a sign-in sets a __Host- session cookie that is HttpOnly, Secure and
// SameSite=Lax for 30 days, the session ends after 30 days, its token is stored only as a hash, and each sign-in
// issues a new token and ends the browser's earlier one; sign-out ends the session and removes the cookie; sign-up and
// sign-in answer the same and take similar time whether or not the address has an account, and a sign-up with a
// registered address emails a sign-in link instead; failed sign-ins make the next attempt wait longer, counted by
// email address and by IP address, and a successful sign-in clears the wait; sign-up allows 5 per IP address a day;
// invalid addresses, short and common passwords are refused; every write from another origin or without one is
// refused; the stored password hash keeps its Argon2id parameters; the Brevo sender reads its key and addresses from
// the environment and sends plain text only; the production function has no outbox route.
// Each test uses the shared migrated in-memory PGlite database of tests/api-setup.js with fresh addresses and IPs.
// Run: pnpm exec node tests/check-accounts.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newId } from '../public/js/rsvp.js';
import { createApi } from '../server/api.js';
import { createBrevoSender } from '../server/mail.js';
import { ORIGIN, PASSWORD, host, party, setup, signedIn } from './api-setup.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const freshEmail = () => `host-${newId()}@example.test`.toLowerCase();

// An API with a clock that the test moves: tick(ms) moves it forward.
async function clocked() {
  let time = Date.now();
  const api = await setup(undefined, { now: () => new Date(time) });
  return { ...api, tick: (ms) => (time += ms) };
}

// The link in the last email to address, or null.
function lastLink(outbox, address) {
  const message = outbox.messages.findLast((m) => m.to === address);
  return message?.text.match(/https?:\/\/\S+/)?.[0] ?? null;
}

const tokenOf = (link) => new URL(link).hash.replace(/^#token=/, '');

test('a sign-up emails a plain text verification link that states how long it works', async () => {
  const { browser, outbox } = await setup();
  const email = freshEmail();
  const result = await browser().signUp(email, PASSWORD);
  assert.deepEqual([result.status, result.data], [202, {}]);
  const message = outbox.messages.findLast((m) => m.to === email);
  assert.deepEqual(Object.keys(message).sort(), ['sentAt', 'subject', 'text', 'to']);
  assert.match(message.text, new RegExp(`^${ORIGIN}/verify-email\\.html#token=[A-Za-z0-9_-]{43}$`, 'm'));
  assert.match(message.text, /for 60 minutes/);
});

test('a Romanian sign-up gets a Romanian email that links the Romanian page', async () => {
  const { browser, outbox } = await setup();
  const email = freshEmail();
  await browser(newId(), 'ro').signUp(email, PASSWORD);
  const message = outbox.messages.findLast((m) => m.to === email);
  assert.match(message.text, new RegExp(`^${ORIGIN}/ro/confirmare-email\\.html#token=`, 'm'));
  assert.match(message.text, /timp de 60 de minute/);
});

test('the verification link verifies the account once', async () => {
  const api = await setup();
  const email = freshEmail();
  const browser = api.browser();
  await browser.signUp(email, PASSWORD);
  const token = tokenOf(lastLink(api.outbox, email));
  assert.equal((await browser.signInAccount(email, PASSWORD)).data.verified, false);
  assert.equal((await browser.verifyEmail(token)).status, 200);
  assert.deepEqual((await browser.loadAccount()).data, { email, verified: true });
  const again = await browser.verifyEmail(token);
  assert.equal(again.status, 400);
  assert.match(again.message, /expired or was already used/);
});

test('the verification link expires after 1 hour', async () => {
  const api = await clocked();
  const early = freshEmail();
  const late = freshEmail();
  await api.browser(newId()).signUp(early, PASSWORD);
  await api.browser(newId()).signUp(late, PASSWORD);
  api.tick(HOUR - 1000);
  assert.equal((await api.browser().verifyEmail(tokenOf(lastLink(api.outbox, early)))).status, 200);
  api.tick(2000);
  assert.equal((await api.browser().verifyEmail(tokenOf(lastLink(api.outbox, late)))).status, 400);
});

test('the verification link and the session token are stored only as hashes', async () => {
  const api = await setup();
  const email = freshEmail();
  const browser = api.browser();
  await browser.signUp(email, PASSWORD);
  const token = tokenOf(lastLink(api.outbox, email));
  await browser.signInAccount(email, PASSWORD);
  const session = browser.jar.get('__Host-session');
  const dump = JSON.stringify([
    (await api.db.query('select * from email_links', [])).rows,
    (await api.db.query('select * from sessions', [])).rows,
    (await api.db.query('select * from accounts', [])).rows,
  ]);
  assert.ok(session);
  assert.ok(!dump.includes(token), 'the verification token is stored');
  assert.ok(!dump.includes(session), 'the session token is stored');
  assert.ok(!dump.includes(PASSWORD), 'the password is stored');
});

test('a new verification link replaces the earlier one', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api, { verify: false });
  const first = tokenOf(lastLink(api.outbox, email));
  const resent = await browser.resendVerification();
  assert.deepEqual([resent.status, resent.data], [202, {}]);
  const second = tokenOf(lastLink(api.outbox, email));
  assert.notEqual(first, second);
  assert.equal((await browser.verifyEmail(first)).status, 400);
  assert.equal((await browser.verifyEmail(second)).status, 200);
});

test('a new verification link needs a session and an unverified account', async () => {
  const api = await setup();
  assert.equal((await api.browser().resendVerification()).status, 401);
  const { browser } = await signedIn(api);
  const verified = await browser.resendVerification();
  assert.deepEqual([verified.status, verified.message], [409, 'This email address is already confirmed.']);
});

test('an account gets at most 5 new verification links a day', async () => {
  const api = await clocked();
  const { email, browser } = await signedIn(api, { verify: false });
  for (let i = 0; i < 5; i += 1) assert.equal((await browser.resendVerification()).status, 202);
  const before = api.outbox.messages.filter((m) => m.to === email).length;
  assert.equal((await browser.resendVerification()).status, 429);
  assert.equal(api.outbox.messages.filter((m) => m.to === email).length, before);
  api.tick(DAY);
  assert.equal((await browser.resendVerification()).status, 202);
});

test('a sign-in sets a __Host- session cookie that is HttpOnly, Secure and SameSite=Lax for 30 days', async () => {
  const api = await setup();
  const email = freshEmail();
  await api.browser().signUp(email, PASSWORD);
  const response = await api.raw('/api/account/sign-in', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-real-ip': newId() },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  assert.equal(response.status, 200);
  const [cookie] = response.headers.getSetCookie();
  const [pair, ...attributes] = cookie.split('; ');
  assert.match(pair, /^__Host-session=[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(attributes.sort(), ['HttpOnly', 'Max-Age=2592000', 'Path=/', 'SameSite=Lax', 'Secure']);
  assert.deepEqual(await response.json(), { email, verified: false });
});

test('a session ends after 30 days', async () => {
  const api = await clocked();
  const { email, browser } = await signedIn(api);
  api.tick(30 * DAY - 1000);
  assert.deepEqual((await browser.loadAccount()).data, { email, verified: true });
  api.tick(2000);
  const expired = await browser.loadAccount();
  assert.deepEqual([expired.status, expired.message], [401, 'You are signed out. Sign in and try again.']);
});

test('every sign-in issues a new token and ends the browser’s earlier session', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  const first = browser.jar.get('__Host-session');
  await browser.signInAccount(email, PASSWORD);
  const second = browser.jar.get('__Host-session');
  assert.notEqual(first, second);
  const old = await api.raw('/api/account', { headers: { cookie: `__Host-session=${first}` } });
  assert.equal(old.status, 401);
  assert.equal((await browser.loadAccount()).status, 200);
});

test('sign-in on a second browser keeps the first one signed in', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  const other = api.browser(newId());
  assert.equal((await other.signInAccount(email, PASSWORD)).status, 200);
  assert.equal((await browser.loadAccount()).status, 200);
});

test('sign-out ends the session and removes the cookie', async () => {
  const api = await setup();
  const { browser } = await signedIn(api);
  const token = browser.jar.get('__Host-session');
  const result = await browser.signOut();
  assert.equal(result.status, 204);
  assert.equal(browser.jar.has('__Host-session'), false);
  const old = await api.raw('/api/account', { headers: { cookie: `__Host-session=${token}` } });
  assert.equal(old.status, 401);
});

test('a sign-up answers the same whether or not the address has an account', async () => {
  const api = await setup();
  const { email } = await signedIn(api);
  const known = await api.browser(newId()).signUp(email, 'another password 7');
  const unknown = await api.browser(newId()).signUp(freshEmail(), 'another password 7');
  assert.deepEqual([known.status, known.data], [unknown.status, unknown.data]);
});

test('a sign-up with a registered address emails a sign-in link and keeps the password', async () => {
  const api = await setup();
  const { email } = await signedIn(api);
  await api.browser(newId()).signUp(email, 'another password 7');
  const message = api.outbox.messages.findLast((m) => m.to === email);
  assert.match(message.text, new RegExp(`^${ORIGIN}/sign-in\\.html$`, 'm'));
  assert.match(message.text, /does not expire/);
  assert.equal((await api.browser(newId()).signInAccount(email, 'another password 7')).status, 401);
  assert.equal((await api.browser(newId()).signInAccount(email, PASSWORD)).status, 200);
});

test('a sign-in answers the same for a wrong password and an unknown address', async () => {
  const api = await setup();
  const { email } = await signedIn(api);
  const wrong = await api.browser(newId()).signInAccount(email, 'not the password');
  const unknown = await api.browser(newId()).signInAccount(freshEmail(), 'not the password');
  assert.deepEqual([wrong.status, wrong.data], [401, { error: 'The email address or the password is wrong.' }]);
  assert.deepEqual([unknown.status, unknown.data], [wrong.status, wrong.data]);
});

// The median times in milliseconds of 5 runs each of known and unknown, which alternate, so a burst of load from the
// check files that run in parallel slows both alike.
async function medianTimes(known, unknown) {
  const times = [[], []];
  for (let i = 0; i < 5; i += 1) {
    for (const [index, action] of [known, unknown].entries()) {
      const start = performance.now();
      await action();
      times[index].push(performance.now() - start);
    }
  }
  return times.map((list) => list.sort((a, b) => a - b)[2]);
}

test('sign-up and sign-in take similar time whether or not the address has an account', async () => {
  const api = await setup();
  const { email } = await signedIn(api);
  const signIns = await medianTimes(
    () => api.browser(newId()).signInAccount(email, `wrong ${newId()}`),
    () => api.browser(newId()).signInAccount(freshEmail(), 'wrong password'),
  );
  const signUps = await medianTimes(
    () => api.browser(newId()).signUp(email, PASSWORD),
    () => api.browser(newId()).signUp(freshEmail(), PASSWORD),
  );
  for (const [known, unknown] of [signIns, signUps]) {
    assert.ok(unknown > known / 2 && unknown < known * 2, `${known} ms with an account, ${unknown} ms without`);
  }
});

test('each failed sign-in of an address makes the next attempt wait longer', async () => {
  const api = await clocked();
  const { email } = await signedIn(api);
  const attempt = (password) => api.browser(newId()).signInAccount(email, password);
  for (let i = 0; i < 3; i += 1) assert.equal((await attempt('wrong password')).status, 401);
  const waiting = await attempt(PASSWORD);
  assert.deepEqual([waiting.status, waiting.data.retryAfter], [429, 1]);
  api.tick(1000);
  assert.equal((await attempt('wrong password')).status, 401);
  assert.equal((await attempt(PASSWORD)).data.retryAfter, 2);
  api.tick(2000);
  assert.equal((await attempt('wrong password')).status, 401);
  assert.equal((await attempt(PASSWORD)).data.retryAfter, 4);
  api.tick(4000);
  assert.equal((await attempt(PASSWORD)).status, 200);
  assert.equal((await attempt('wrong password')).status, 401);
});

test('failed sign-ins of an unknown address wait the same as those of a known one', async () => {
  const api = await clocked();
  const email = freshEmail();
  for (let i = 0; i < 3; i += 1) assert.equal((await api.browser(newId()).signInAccount(email, 'wrong')).status, 401);
  assert.deepEqual((await api.browser(newId()).signInAccount(email, 'wrong')).data.retryAfter, 1);
});

test('failed sign-ins from one IP address make it wait after 20, across addresses', async () => {
  const api = await clocked();
  const ip = newId();
  for (let i = 0; i < 20; i += 1) {
    assert.equal((await api.browser(ip).signInAccount(freshEmail(), 'wrong password')).status, 401);
  }
  const { email } = await signedIn(api);
  const waiting = await api.browser(ip).signInAccount(email, PASSWORD);
  assert.deepEqual([waiting.status, waiting.data.retryAfter], [429, 1]);
  assert.equal((await api.browser(newId()).signInAccount(email, PASSWORD)).status, 200);
});

test('sign-up allows 5 accounts per IP address a day', async () => {
  const api = await clocked();
  const ip = newId();
  for (let i = 0; i < 5; i += 1) assert.equal((await api.browser(ip).signUp(freshEmail(), PASSWORD)).status, 202);
  const refused = await api.browser(ip).signUp(freshEmail(), PASSWORD);
  assert.deepEqual(
    [refused.status, refused.message],
    [429, 'This connection has created 5 accounts today. Try again tomorrow.'],
  );
  assert.equal((await api.browser(newId()).signUp(freshEmail(), PASSWORD)).status, 202);
  api.tick(DAY);
  assert.equal((await api.browser(ip).signUp(freshEmail(), PASSWORD)).status, 202);
});

test('a sign-up refuses an invalid address, a short password and a common password', async () => {
  const api = await setup();
  const cases = [
    ['not an address', PASSWORD, 'Enter a valid email address.'],
    [freshEmail(), 'too short', 'Choose a password of 10 to 256 characters.'],
    [freshEmail(), 'QWERTYUIOP', 'This password is one of the most common passwords. Choose another one.'],
  ];
  for (const [email, password, message] of cases) {
    const result = await api.browser(newId()).signUp(email, password);
    assert.deepEqual([result.status, result.message], [400, message]);
  }
  assert.equal(api.outbox.messages.length, 0);
});

test('an address signs in in any case and with spaces around it', async () => {
  const api = await setup();
  const email = freshEmail();
  await api.browser(newId()).signUp(email, PASSWORD);
  assert.equal((await api.browser(newId()).signInAccount(` ${email.toUpperCase()} `, PASSWORD)).status, 200);
});

test('the stored password hash keeps its Argon2id parameters', async () => {
  const api = await setup();
  const email = freshEmail();
  await api.browser(newId()).signUp(email, PASSWORD);
  const { rows } = await api.db.query('select password_hash from accounts where email = $1', [email]);
  assert.match(rows[0].password_hash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
});

test('every write from another origin or without an origin is refused, and reads are not', async () => {
  const api = await setup();
  const email = freshEmail();
  const body = JSON.stringify({ email, password: PASSWORD });
  for (const origin of ['https://evil.test', 'null', undefined]) {
    const headers = { 'content-type': 'application/json', origin };
    if (!origin) delete headers.origin;
    const request = new Request(new URL('/api/account/sign-up', ORIGIN), { method: 'POST', headers, body });
    const response = await createApi(api.db)(request);
    assert.equal(response.status, 403, String(origin));
  }
  const cred = host();
  const publish = await api.raw(`/api/events/${cred.id}`, {
    method: 'PUT',
    headers: { origin: 'https://evil.test', authorization: `Bearer ${cred.secret}` },
    body: JSON.stringify({ t: party.t, d: party.d }),
  });
  assert.deepEqual(
    [publish.status, (await publish.json()).error],
    [403, 'This request did not come from a Petalpost page. Reload the page and try again.'],
  );
  assert.equal(api.outbox.messages.length, 0);
  assert.equal((await api.raw('/api/account', { headers: { origin: 'https://evil.test' } })).status, 401);
});

test('a write from the https form of the request origin is accepted', async () => {
  const api = await setup();
  const response = await api.raw('/api/account/sign-out', {
    method: 'POST',
    headers: { origin: 'https://petalpost.test' },
    body: '{}',
  });
  assert.equal(response.status, 204);
});

test('the Brevo sender reads its key and addresses from the environment and sends plain text only', async () => {
  const calls = [];
  const env = { BREVO_API_KEY: 'key-123', MAIL_FROM: 'hello@mail.example', MAIL_REPLY_TO: 'contact@example.test' };
  const sender = createBrevoSender(env, async (url, init) => {
    calls.push({ url, init });
    return new Response('{}', { status: 201 });
  });
  await sender.send({ to: 'host@example.test', subject: 'Subject', text: 'Body https://example.test/x' });
  assert.equal(calls[0].url, 'https://api.brevo.com/v3/smtp/email');
  assert.ok(calls[0].init.signal instanceof AbortSignal);
  assert.equal(calls[0].init.headers['api-key'], 'key-123');
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    sender: { name: 'Petalpost', email: 'hello@mail.example' },
    to: [{ email: 'host@example.test' }],
    replyTo: { email: 'contact@example.test' },
    subject: 'Subject',
    textContent: 'Body https://example.test/x',
  });
  await assert.rejects(
    createBrevoSender({}, async () => new Response()).send({ to: 'a@b.c', subject: 's', text: 't' }),
  );
  const refused = createBrevoSender(env, async () => new Response('{}', { status: 401 }));
  await assert.rejects(refused.send({ to: 'a@b.c', subject: 's', text: 't' }));
});

test('a sign-up whose email fails still answers the same', async () => {
  const failing = { send: async () => Promise.reject(new Error('down')) };
  const api = await setup(undefined, { mailer: failing });
  const result = await api.browser(newId()).signUp(freshEmail(), PASSWORD);
  assert.deepEqual([result.status, result.data], [202, {}]);
});

test('the production function has no outbox route', async () => {
  const { default: deployment } = await import('../api/index.js');
  const response = await deployment.fetch(new Request('https://www.petalpost.ro/api/outbox'));
  assert.equal(response.status, 404);
});

test('the deployed function routes PATCH through the API origin check', async () => {
  const { default: deployment } = await import('../api/index.js');
  const request = new Request('https://petalpost.test/api/events/AAAAAAAAAAAAAAAAAAAAAA/wishes/manage', {
    method: 'PATCH',
  });
  const response = await deployment.fetch(request);
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /did not come from a Petalpost page/);
});
