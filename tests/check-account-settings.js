// Fails when the password reset, the account settings or the account retention break. Checks: a reset request emails
// a plain text link to the page of its language that states its hour, answers the same whether or not the address has
// an account, and allows 5 per address and 20 per IP address a day; the reset link sets a new password once, expires
// after 1 hour, is stored only as a hash, keeps the password rules and ends every session; changing the password asks
// for the current one, keeps the password rules, needs a session, ends every other session, and wrong current
// passwords wait as failed sign-ins do; sign out everywhere ends every session and removes the cookie; a new email
// address takes effect only after its emailed link, which expires after 1 hour, and asking for it needs the password
// and a valid address, while an address that has an account answers the same and gets no link; the export holds the
// account, its invitations, their parties and their replies, without a secret or a hash; deleting the account asks for
// the password and removes its sessions, invitations, parties and replies; the retention job deletes an unverified
// account after 7 days, warns an inactive account in its sign-up language 30 days before it deletes it after 24
// months, with a link on the site origin that createApi gets, and a sign-in after the warning keeps the account;
// the 30 days start at mail acceptance, overlapping retention runs send one warning, and failed sends are retried.
// A new email address or a new password ends the reset links sent before.
// Each test uses the shared migrated in-memory PGlite database of tests/api-setup.js with fresh addresses and IPs,
// except the retention checks, which each use a database of their own.
// Run: pnpm exec node tests/check-account-settings.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeInviteData } from '../public/js/invite.js';
import { newId } from '../public/js/rsvp.js';
import { getTemplate } from '../public/js/templates.js';
import { ORIGIN, PASSWORD, host, openDatabase, setup, signedIn } from './api-setup.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NEW_PASSWORD = 'quince ribbon 81';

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

const cookieOf = (browser) => `__Host-session=${browser.jar.get('__Host-session')}`;

const tokenOf = (link) => new URL(link).hash.replace(/^#token=/, '');

test('a reset request emails a plain text link to the reset page that states how long it works', async () => {
  const api = await setup();
  const { email } = await signedIn(api);
  const result = await api.browser(newId()).requestReset(email);
  assert.deepEqual([result.status, result.data], [202, {}]);
  const message = api.outbox.messages.findLast((m) => m.to === email);
  assert.match(message.text, new RegExp(`^${ORIGIN}/reset-password\\.html#token=[A-Za-z0-9_-]{43}$`, 'm'));
  assert.match(message.text, /for 60 minutes/);
});

test('a Romanian reset request gets a Romanian email that links the Romanian page', async () => {
  const api = await setup();
  const { email } = await signedIn(api);
  await api.browser(newId(), 'ro').requestReset(email);
  const message = api.outbox.messages.findLast((m) => m.to === email);
  assert.match(message.text, new RegExp(`^${ORIGIN}/ro/resetare-parola\\.html#token=`, 'm'));
  assert.match(message.text, /timp de 60 de minute/);
});

test('a reset request answers the same whether or not the address has an account', async () => {
  const api = await setup();
  const { email } = await signedIn(api);
  const known = await api.browser(newId()).requestReset(email);
  const unknown = await api.browser(newId()).requestReset(freshEmail());
  const invalid = await api.browser(newId()).requestReset('not an address');
  assert.deepEqual([known.status, known.data], [202, {}]);
  assert.deepEqual([unknown.status, unknown.data], [202, {}]);
  assert.deepEqual([invalid.status, invalid.data], [202, {}]);
});

// Emailing both kinds of address keeps the answer time similar, as a sign-up does.
test('a reset request for an address without an account emails a sign-up link instead', async () => {
  const api = await setup();
  const email = freshEmail();
  await api.browser(newId()).requestReset(email);
  const message = api.outbox.messages.findLast((m) => m.to === email);
  assert.match(message.text, new RegExp(`^${ORIGIN}/sign-up\\.html$`, 'm'));
  assert.match(message.text, /has no account/);
});

test('an address gets at most 5 reset requests a day, known or not', async () => {
  const api = await clocked();
  const { email } = await signedIn(api);
  const unknown = freshEmail();
  for (const address of [email, unknown]) {
    for (let i = 0; i < 5; i += 1) assert.equal((await api.browser(newId()).requestReset(address)).status, 202);
    const refused = await api.browser(newId()).requestReset(address);
    assert.deepEqual(
      [refused.status, refused.message],
      [429, 'You have asked for several new links today. Try again tomorrow.'],
    );
  }
  assert.equal(api.outbox.messages.filter((m) => m.to === email && /reset-password/.test(m.text)).length, 5);
  api.tick(DAY);
  assert.equal((await api.browser(newId()).requestReset(email)).status, 202);
});

test('an IP address gets at most 20 reset requests a day', async () => {
  const api = await clocked();
  const ip = newId();
  for (let i = 0; i < 20; i += 1) assert.equal((await api.browser(ip).requestReset(freshEmail())).status, 202);
  assert.equal((await api.browser(ip).requestReset(freshEmail())).status, 429);
  assert.equal((await api.browser(newId()).requestReset(freshEmail())).status, 202);
  api.tick(DAY);
  assert.equal((await api.browser(ip).requestReset(freshEmail())).status, 202);
});

test('the reset link sets a new password once and ends every session', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  const other = api.browser(newId());
  await other.signInAccount(email, PASSWORD);
  await api.browser(newId()).requestReset(email);
  const token = tokenOf(lastLink(api.outbox, email));
  const reset = await api.browser(newId()).resetPassword(token, NEW_PASSWORD);
  assert.deepEqual([reset.status, reset.data], [200, {}]);
  assert.equal((await browser.loadAccount()).status, 401);
  assert.equal((await other.loadAccount()).status, 401);
  assert.equal((await api.browser(newId()).signInAccount(email, PASSWORD)).status, 401);
  assert.equal((await api.browser(newId()).signInAccount(email, NEW_PASSWORD)).status, 200);
  const again = await api.browser(newId()).resetPassword(token, 'another fine password');
  assert.deepEqual(
    [again.status, again.message],
    [400, 'This reset link has expired or was already used. Ask for a new one.'],
  );
});

test('the reset link expires after 1 hour', async () => {
  const api = await clocked();
  const { email: early } = await signedIn(api);
  const { email: late } = await signedIn(api);
  await api.browser(newId()).requestReset(early);
  await api.browser(newId()).requestReset(late);
  api.tick(HOUR - 1000);
  assert.equal((await api.browser().resetPassword(tokenOf(lastLink(api.outbox, early)), NEW_PASSWORD)).status, 200);
  api.tick(2000);
  assert.equal((await api.browser().resetPassword(tokenOf(lastLink(api.outbox, late)), NEW_PASSWORD)).status, 400);
});

test('the reset link is stored only as a hash and keeps the password rules', async () => {
  const api = await setup();
  const { email } = await signedIn(api);
  await api.browser(newId()).requestReset(email);
  const token = tokenOf(lastLink(api.outbox, email));
  const dump = JSON.stringify((await api.db.query('select * from email_links', [])).rows);
  assert.ok(!dump.includes(token), 'the reset token is stored');
  const common = await api.browser(newId()).resetPassword(token, 'QWERTYUIOP');
  assert.deepEqual(
    [common.status, common.message],
    [400, 'This password is one of the most common passwords. Choose another one.'],
  );
  assert.equal((await api.browser(newId()).resetPassword(token, NEW_PASSWORD)).status, 200);
});

test('changing the password asks for the current one and ends every other session', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  const other = api.browser(newId());
  await other.signInAccount(email, PASSWORD);
  const wrong = await browser.changePassword('not the password', NEW_PASSWORD);
  assert.deepEqual([wrong.status, wrong.message], [403, 'The password is wrong.']);
  assert.equal((await other.loadAccount()).status, 200);
  const changed = await browser.changePassword(PASSWORD, NEW_PASSWORD);
  assert.deepEqual([changed.status, changed.data], [200, {}]);
  assert.equal((await browser.loadAccount()).status, 200);
  assert.equal((await other.loadAccount()).status, 401);
  assert.equal((await api.browser(newId()).signInAccount(email, PASSWORD)).status, 401);
  assert.equal((await api.browser(newId()).signInAccount(email, NEW_PASSWORD)).status, 200);
});

test('changing the password keeps the password rules and needs a session', async () => {
  const api = await setup();
  const { browser } = await signedIn(api);
  const common = await browser.changePassword(PASSWORD, 'QWERTYUIOP');
  assert.deepEqual(
    [common.status, common.message],
    [400, 'This password is one of the most common passwords. Choose another one.'],
  );
  assert.equal((await api.browser(newId()).changePassword(PASSWORD, NEW_PASSWORD)).status, 401);
});

test('wrong current passwords make the next attempt wait, as failed sign-ins do', async () => {
  const api = await clocked();
  const { browser } = await signedIn(api);
  for (let i = 0; i < 3; i += 1)
    assert.equal((await browser.changePassword('wrong password', NEW_PASSWORD)).status, 403);
  const waiting = await browser.changePassword(PASSWORD, NEW_PASSWORD);
  assert.deepEqual([waiting.status, waiting.data.retryAfter], [429, 1]);
  api.tick(1000);
  assert.equal((await browser.changePassword(PASSWORD, NEW_PASSWORD)).status, 200);
});

test('sign out everywhere ends every session of the account and removes the cookie', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  const other = api.browser(newId());
  await other.signInAccount(email, PASSWORD);
  const result = await browser.signOutEverywhere();
  assert.equal(result.status, 204);
  assert.equal(browser.jar.has('__Host-session'), false);
  assert.equal((await other.loadAccount()).status, 401);
  assert.equal((await api.browser(newId()).signOutEverywhere()).status, 401);
});

test('a new email address takes effect only after the host opens the link sent to it', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  const next = freshEmail();
  const asked = await browser.changeEmail(next, PASSWORD);
  assert.deepEqual([asked.status, asked.data], [202, {}]);
  assert.equal((await browser.loadAccount()).data.email, email);
  assert.equal((await api.browser(newId()).signInAccount(next, PASSWORD)).status, 401);
  const message = api.outbox.messages.findLast((m) => m.to === next);
  assert.match(message.text, new RegExp(`^${ORIGIN}/verify-email\\.html#token=[A-Za-z0-9_-]{43}$`, 'm'));
  assert.match(message.text, /for 60 minutes/);
  assert.equal((await browser.verifyEmail(tokenOf(lastLink(api.outbox, next)))).status, 200);
  assert.deepEqual((await browser.loadAccount()).data, { email: next, verified: true });
  assert.equal((await api.browser(newId()).signInAccount(email, PASSWORD)).status, 401);
  assert.equal((await api.browser(newId()).signInAccount(next, PASSWORD)).status, 200);
});

test('changing the email address asks for the password and a valid address', async () => {
  const api = await setup();
  const { browser } = await signedIn(api);
  const wrong = await browser.changeEmail(freshEmail(), 'not the password');
  assert.deepEqual([wrong.status, wrong.message], [403, 'The password is wrong.']);
  const invalid = await browser.changeEmail('not an address', PASSWORD);
  assert.deepEqual([invalid.status, invalid.message], [400, 'Enter a valid email address.']);
  assert.equal((await api.browser(newId()).changeEmail(freshEmail(), PASSWORD)).status, 401);
});

test('a new address that already has an account answers the same and gets no link', async () => {
  const api = await setup();
  const { browser } = await signedIn(api);
  const { email: taken } = await signedIn(api);
  const before = api.outbox.messages.length;
  const asked = await browser.changeEmail(taken, PASSWORD);
  assert.deepEqual([asked.status, asked.data], [202, {}]);
  assert.equal(api.outbox.messages.length, before);
});

test('the email change link expires after 1 hour', async () => {
  const api = await clocked();
  const { browser } = await signedIn(api);
  const next = freshEmail();
  await browser.changeEmail(next, PASSWORD);
  api.tick(HOUR + 1000);
  assert.equal((await browser.verifyEmail(tokenOf(lastLink(api.outbox, next)))).status, 400);
});

// Publishes a guest-list invitation from browser with one party that has replied, and gives their ids.
async function invitationWithReply(browser, title) {
  const cred = host();
  const d = makeInviteData(getTemplate('birthday'), { title, mode: 'guestList', date: '2099-06-15' });
  assert.equal((await browser.publish(cred, { t: 'birthday', d })).status, 201);
  const partyId = newId();
  assert.equal((await browser.addParty(cred, partyId, { name: 'The Popescus', defaultSeats: 2 })).status, 201);
  const reply = { attending: true, partySize: 2, note: 'See you there' };
  assert.equal((await browser.saveHostPartyReply(cred, partyId, reply)).status, 201);
  return { cred, partyId };
}

test('the export holds the account, its invitations, their parties and their replies', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  const { cred, partyId } = await invitationWithReply(browser, 'Export party');
  const response = await api.raw('/api/account/export', { headers: { cookie: cookieOf(browser) } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-disposition'), 'attachment; filename="petalpost-account.json"');
  const data = await response.json();
  assert.deepEqual([data.account.email, data.account.verified], [email, true]);
  assert.deepEqual(
    data.invitations.map((i) => [i.id, i.d.title]),
    [[cred.id, 'Export party']],
  );
  const [invitation] = data.invitations;
  assert.deepEqual(
    invitation.parties.map((p) => [p.id, p.name, p.defaultSeats]),
    [[partyId, 'The Popescus', 2]],
  );
  assert.deepEqual(
    invitation.replies.map((r) => [r.partyId, r.attending, r.partySize, r.note]),
    [[partyId, true, 2, 'See you there']],
  );
  assert.ok(!/secret|hash|link_?key/i.test(JSON.stringify(data)), 'the export holds a secret or a hash');
  assert.equal((await api.browser(newId()).exportAccount()).status, 401);
});

test('deleting the account asks for the password, then removes its sessions, invitations and replies', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  const other = api.browser(newId());
  await other.signInAccount(email, PASSWORD);
  const { cred } = await invitationWithReply(browser, 'Gone party');
  const wrong = await browser.deleteAccount('not the password');
  assert.deepEqual([wrong.status, wrong.message], [403, 'The password is wrong.']);
  assert.equal((await browser.loadAccount()).status, 200);
  assert.equal((await browser.deleteAccount(PASSWORD)).status, 204);
  assert.equal(browser.jar.has('__Host-session'), false);
  assert.equal((await other.loadAccount()).status, 401);
  assert.equal((await api.browser(newId()).loadEvent(cred.id)).status, 404);
  assert.equal((await api.browser(newId()).signInAccount(email, PASSWORD)).status, 401);
  const left = await api.db.query(
    `select (select count(*) from parties where event_id = $1)::int as parties,
            (select count(*) from responses where event_id = $1)::int as replies`,
    [cred.id],
  );
  assert.deepEqual(left.rows[0], { parties: 0, replies: 0 });
});

// An API over a database of its own, so retention deletes no other test's account, with a clock that tick moves.
async function retentionApi(t) {
  const db = await openDatabase();
  t.after(() => db.close());
  let time = Date.now();
  const api = await setup(db, { now: () => new Date(time) });
  await db.query('delete from accounts', []);
  return { ...api, tick: (ms) => (time += ms), retention: async () => (await api.raw('/api/retention')).json() };
}

test('the retention job deletes an unverified account after 7 days', async (t) => {
  const api = await retentionApi(t);
  const { email: unverified } = await signedIn(api, { verify: false });
  const { email: verified } = await signedIn(api);
  api.tick(7 * DAY - 1000);
  assert.equal((await api.retention()).accounts, 0);
  assert.equal((await api.browser(newId()).signInAccount(unverified, PASSWORD)).status, 200);
  api.tick(2000);
  assert.equal((await api.retention()).accounts, 1);
  assert.equal((await api.browser(newId()).signInAccount(unverified, PASSWORD)).status, 401);
  assert.equal((await api.browser(newId()).signInAccount(verified, PASSWORD)).status, 200);
});

test('the retention job warns an inactive account 30 days before it deletes it after 24 months', async (t) => {
  const api = await retentionApi(t);
  const { email } = await signedIn(api);
  const start = Date.now();
  // 24 months after the last sign-in, the calendar way, and the warning 30 days before.
  const deletion = new Date(start);
  deletion.setUTCMonth(deletion.getUTCMonth() + 24);
  api.tick(deletion.getTime() - start - 30 * DAY - 1000);
  assert.deepEqual(await api.retention(), { deleted: 0, accounts: 0, warned: 0 });
  api.tick(2000);
  assert.deepEqual(await api.retention(), { deleted: 0, accounts: 0, warned: 1 });
  const warning = api.outbox.messages.findLast((m) => m.to === email);
  assert.match(warning.text, new RegExp(`^${ORIGIN}/sign-in\\.html$`, 'm'));
  assert.match(warning.text, /in 30 days/);
  assert.deepEqual(await api.retention(), { deleted: 0, accounts: 0, warned: 0 });
  api.tick(30 * DAY - 2000);
  assert.equal((await api.retention()).accounts, 0);
  api.tick(2000);
  assert.equal((await api.retention()).accounts, 1);
  assert.equal((await api.browser(newId()).signInAccount(email, PASSWORD)).status, 401);
});

test('the 30 days start when the mail service accepts the warning', async (t) => {
  const api = await retentionApi(t);
  await signedIn(api);
  api.tick(24 * 31 * DAY - 30 * DAY);
  const send = api.outbox.send.bind(api.outbox);
  api.outbox.send = async (message) => {
    api.tick(5000);
    await send(message);
  };
  assert.equal((await api.retention()).warned, 1);
  api.tick(30 * DAY - 1000);
  assert.equal((await api.retention()).accounts, 0);
  api.tick(1000);
  assert.equal((await api.retention()).accounts, 1);
});

test('a sign-in after the warning keeps the inactive account', async (t) => {
  const api = await retentionApi(t);
  const { email } = await signedIn(api);
  api.tick(24 * 31 * DAY - 30 * DAY);
  assert.equal((await api.retention()).warned, 1);
  api.tick(10 * DAY);
  assert.equal((await api.browser(newId()).signInAccount(email, PASSWORD)).status, 200);
  api.tick(30 * DAY);
  assert.deepEqual(await api.retention(), { deleted: 0, accounts: 0, warned: 0 });
});

test('the inactivity warning goes out in the language of the sign-up', async (t) => {
  const api = await retentionApi(t);
  const email = freshEmail();
  await api.browser(newId(), 'ro').signUp(email, PASSWORD);
  const link = lastLink(api.outbox, email);
  await api.browser(newId()).verifyEmail(tokenOf(link));
  api.tick(24 * 31 * DAY - 30 * DAY);
  await api.retention();
  const warning = api.outbox.messages.findLast((m) => m.to === email);
  assert.match(warning.text, new RegExp(`^${ORIGIN}/ro/autentificare\\.html$`, 'm'));
  assert.match(warning.text, /Peste 30 de zile/);
});

test('the inactivity warning links the site origin that createApi gets', async (t) => {
  const db = await openDatabase();
  t.after(() => db.close());
  let time = Date.now();
  const api = await setup(db, { now: () => new Date(time), siteOrigin: 'https://www.example.test' });
  await db.query('delete from accounts', []);
  const { email } = await signedIn(api);
  time += 24 * 31 * DAY - 30 * DAY;
  await api.raw('/api/retention');
  const warning = api.outbox.messages.findLast((m) => m.to === email);
  assert.match(warning.text, /^https:\/\/www\.example\.test\/sign-in\.html$/m);
});

// A capture outbox whose sends take a while, so two retention runs overlap, and fail while fail is set.
function slowOutbox() {
  const outbox = {
    fail: false,
    messages: [],
    async send(message) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      if (outbox.fail) throw new Error('mail down');
      outbox.messages.push(message);
    },
  };
  return outbox;
}

test('two overlapping retention runs send an inactive account one warning', async (t) => {
  const db = await openDatabase();
  t.after(() => db.close());
  let time = Date.now();
  const api = await setup(db, { now: () => new Date(time), mailer: slowOutbox() });
  await db.query('delete from accounts', []);
  const { email } = await signedIn(api);
  time += 24 * 31 * DAY - 30 * DAY;
  const runs = await Promise.all([api.raw('/api/retention'), api.raw('/api/retention')]);
  const warned = (await Promise.all(runs.map((r) => r.json()))).map((body) => body.warned);
  assert.deepEqual(warned.sort(), [0, 1]);
  assert.equal(api.outbox.messages.filter((m) => m.to === email && /deleted/.test(m.subject)).length, 1);
});

test('a warning that fails to send goes out on the next retention run', async (t) => {
  const db = await openDatabase();
  t.after(() => db.close());
  let time = Date.now();
  const api = await setup(db, { now: () => new Date(time), mailer: slowOutbox() });
  await db.query('delete from accounts', []);
  const { email } = await signedIn(api);
  time += 24 * 31 * DAY - 30 * DAY;
  api.outbox.fail = true;
  assert.equal((await (await api.raw('/api/retention')).json()).warned, 0);
  api.outbox.fail = false;
  assert.equal((await (await api.raw('/api/retention')).json()).warned, 1);
  assert.equal(api.outbox.messages.filter((m) => m.to === email && /deleted/.test(m.subject)).length, 1);
});

test('a new email address or a new password ends the reset links sent before', async () => {
  const api = await setup();
  const { email, browser } = await signedIn(api);
  await api.browser(newId()).requestReset(email);
  const beforeEmailChange = tokenOf(lastLink(api.outbox, email));
  const next = freshEmail();
  await browser.changeEmail(next, PASSWORD);
  assert.equal((await browser.verifyEmail(tokenOf(lastLink(api.outbox, next)))).status, 200);
  assert.equal((await api.browser(newId()).resetPassword(beforeEmailChange, NEW_PASSWORD)).status, 400);
  await api.browser(newId()).requestReset(next);
  const beforePasswordChange = tokenOf(lastLink(api.outbox, next));
  assert.equal((await browser.changePassword(PASSWORD, NEW_PASSWORD)).status, 200);
  assert.equal((await api.browser(newId()).resetPassword(beforePasswordChange, 'another fine password')).status, 400);
  assert.equal((await api.browser(newId()).signInAccount(next, NEW_PASSWORD)).status, 200);
});
