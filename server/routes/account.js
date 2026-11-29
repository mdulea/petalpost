// The account routes of server/api.js:
//
// POST /api/account/sign-up                public; {email, password, lang} creates an unverified account and emails a
//                                          verification link, or emails the address's existing account a sign-in
//                                          link; 202 {} in both cases
// POST /api/account/verify                 public; {token} verifies the account of the link's token, and makes the
//                                          new address of an email change link its address; 200 {}
// POST /api/account/verification           session; {lang} emails a new verification link; 202 {}
// POST /api/account/sign-in                public; {email, password} starts a session and sets its cookie;
//                                          200 {email, verified}
// POST /api/account/sign-out               public; {} ends the request's session and removes its cookie; 204
// GET  /api/account                        session; {email, verified}
// GET  /api/account/invitations            session; {invitations: [{id, t, d}]}, the published invitations the
//                                          account owns, newest first
//
// Sign-up and sign-in hash a password whether or not the address has an account, so both answer the same and take
// similar time either way. A verification link is ${origin}/verify-email.html#token=<token>, or the Romanian page
// for lang ro. Every email link, here and in account-settings.js, works once, for LINK_MINUTES, and only its hash is
// stored; a new link replaces the account's earlier ones of the same purpose. A verify link of purpose email, which
// account-settings.js sends to a new address, also makes that address the account's email address. A sign-up stores
// its lang as the account's email language, and sign-up and sign-in set the account's active_at for retention.js.
// Limits: signUpsPerDay sign-ups per IP address, an option of createApi that is SIGN_UPS_PER_DAY by default, and
// RESENDS_PER_DAY verification emails per account each UTC day. Each sign-in attempt that has not succeeded adds a
// failure to its email address and to its IP address. After FREE_FAILURES of them, the next attempt waits 1 second
// after the last one, and each further failure doubles the wait up to MAX_WAIT_SECONDS; an attempt during the wait
// gets a 429 with {retryAfter} in seconds and checks no password. A successful sign-in clears the failures of its
// address.
import { randomBytes } from 'node:crypto';
import { normalizeLang, pagePath } from '../../public/js/i18n.js';
import { newId, SECRET_PATTERN } from '../../public/js/rsvp.js';
import {
  countToday,
  DAY_MS,
  endSession,
  normalizeEmail,
  saltedKey,
  sessionCookie,
  signedInAccount,
  startSession,
} from '../accounts.js';
import { projectInvitation } from '../invitations.js';
import { accountExistsMail, verificationMail } from '../mail.js';
import { hashPassword, passwordProblem, verifyPassword } from '../passwords.js';
import { hash, json, readBody, Refusal } from './shared.js';

export const LINK_MINUTES = 60;
export const SIGN_UPS_PER_DAY = 5;
export const RESENDS_PER_DAY = 5;
export const FREE_FAILURES = { email: 3, ip: 20 };
export const MAX_WAIT_SECONDS = 15 * 60;

export const routes = [
  { pattern: /^\/api\/account$/, methods: { GET: readAccount } },
  { pattern: /^\/api\/account\/sign-up$/, methods: { POST: signUp } },
  { pattern: /^\/api\/account\/verify$/, methods: { POST: verify } },
  { pattern: /^\/api\/account\/verification$/, methods: { POST: resendVerification } },
  { pattern: /^\/api\/account\/sign-in$/, methods: { POST: signIn } },
  { pattern: /^\/api\/account\/sign-out$/, methods: { POST: signOut } },
  { pattern: /^\/api\/account\/invitations$/, methods: { GET: listInvitations } },
];

// A password hash that matches no password, checked when an address has no account so the answer takes as long.
// It is made at the first sign-in that needs it, so a failure there refuses that request and not the module import.
let noAccountHash;
const noAccount = () =>
  (noAccountHash ??= hashPassword(randomBytes(32).toString('base64url')).catch((error) => {
    noAccountHash = undefined;
    throw error;
  }));

export const ipOf = (request) => request.headers.get('x-real-ip') || 'unknown';

// The site page of route key in lang, on the origin that server/api.js checked.
export const pageUrl = (request, key, lang) => `${request.headers.get('origin')}${pagePath(key, lang)}`;

// The body's email address and password, or a 400 Refusal when either is not a string.
function credentials(body) {
  if (typeof body.email !== 'string' || typeof body.password !== 'string') throw new Refusal(400, 'body');
  return { email: normalizeEmail(body.email), password: body.password };
}

// Sends a message and reports whether the sender accepted it. A failure is logged without the address or the link.
export async function deliver(mailer, message) {
  try {
    await mailer.send(message);
    return true;
  } catch (error) {
    console.error('account email failed', error?.message ?? 'unknown');
    return false;
  }
}

// Stores a new link of purpose for the account, replacing its earlier links of that purpose, and emails
// mail(lang, link, LINK_MINUTES) to the account's address, or to newEmail for purpose email. The link opens the page
// of route key page with #token=<token>. Reports whether the sender accepted the email.
export async function sendLink({ db, request, mailer, now }, account, { purpose, page, lang, mail, newEmail = null }) {
  const token = randomBytes(32).toString('base64url');
  await db.transaction(async (tx) => {
    await tx.query('delete from email_links where account_id = $1 and purpose = $2', [account.id, purpose]);
    await tx.query(
      'insert into email_links (token_hash, account_id, purpose, expires_at, new_email) values ($1, $2, $3, $4, $5)',
      [hash(token), account.id, purpose, new Date(now().getTime() + LINK_MINUTES * 60 * 1000).toISOString(), newEmail],
    );
  });
  const link = `${pageUrl(request, page, lang)}#token=${token}`;
  return deliver(mailer, { to: newEmail ?? account.email, ...mail(lang, link, LINK_MINUTES) });
}

const sendVerification = (context, account, lang) =>
  sendLink(context, account, { purpose: 'verify', page: 'verify-email', lang, mail: verificationMail });

async function signUp(context) {
  const { db, request, signUpsPerDay, mailer, now } = context;
  const body = await readBody(request);
  const { email, password } = credentials(body);
  const lang = normalizeLang(body.lang);
  if (!email) throw new Refusal(400, 'email');
  const problem = passwordProblem(password);
  if (problem) throw new Refusal(400, problem);
  const count = await countToday(db, now(), await saltedKey(db, now(), `sign-up:${ipOf(request)}`));
  if (count > signUpsPerDay) throw new Refusal(429, 'signUpLimit');
  const passwordHash = await hashPassword(password);
  const time = now().toISOString();
  const { rows } = await db.query(
    `insert into accounts (id, email, password_hash, lang, created_at, updated_at, active_at)
     values ($1, $2, $3, $4, $5, $5, $5) on conflict (email) do nothing returning id`,
    [newId(), email, passwordHash, lang, time],
  );
  if (rows[0]) await sendVerification(context, { id: rows[0].id, email }, lang);
  else await deliver(mailer, { to: email, ...accountExistsMail(lang, pageUrl(request, 'sign-in', lang)) });
  return json(202, {});
}

async function verify({ db, request, now }) {
  const { token } = await readBody(request);
  if (typeof token !== 'string' || !SECRET_PATTERN.test(token)) throw new Refusal(400, 'verifyLink');
  return db.transaction(async (tx) => {
    const { rows } = await tx.query(
      `delete from email_links where token_hash = $1 and purpose in ('verify', 'email')
       returning account_id, expires_at, new_email`,
      [hash(token)],
    );
    if (!rows[0] || new Date(rows[0].expires_at) <= now()) throw new Refusal(400, 'verifyLink');
    const { account_id: id, new_email: newEmail } = rows[0];
    if (newEmail && (await tx.query('select 1 from accounts where email = $1', [newEmail])).rows[0]) {
      throw new Refusal(409, 'emailTaken');
    }
    await tx.query(
      `update accounts set email = coalesce($3, email), verified_at = coalesce(verified_at, $2), updated_at = $2
       where id = $1`,
      [id, now().toISOString(), newEmail],
    );
    return json(200, {});
  });
}

async function resendVerification(context) {
  const { db, request, now } = context;
  const body = await readBody(request);
  const account = await signedInAccount(db, request, now());
  if (!account) throw new Refusal(401, 'signedOut');
  if (account.verified) throw new Refusal(409, 'alreadyVerified');
  if ((await countToday(db, now(), `resend:${account.id}`)) > RESENDS_PER_DAY) throw new Refusal(429, 'resendLimit');
  if (!(await sendVerification(context, account, normalizeLang(body.lang)))) throw new Refusal(503, 'mail');
  return json(202, {});
}

// The seconds an attempt still waits after failures, the last at lastFailedAt, with free failures before any wait.
function waitSeconds(failures, lastFailedAt, free, now) {
  if (failures < free) return 0;
  const wait = Math.min(2 ** (failures - free), MAX_WAIT_SECONDS);
  return Math.max(0, Math.ceil(wait - (now.getTime() - new Date(lastFailedAt).getTime()) / 1000));
}

// Counts the attempt as a failure of each key before the password check, so parallel attempts cannot skip a wait,
// or refuses it with 429 while a key waits.
async function countAttempt(db, keys, now) {
  const time = now.toISOString();
  await db.query('delete from sign_in_failures where last_failed_at < $1', [
    new Date(now.getTime() - DAY_MS).toISOString(),
  ]);
  await db.transaction(async (tx) => {
    for (const { key } of keys) {
      await tx.query(
        'insert into sign_in_failures (key, failures, last_failed_at) values ($1, 0, $2) on conflict (key) do nothing',
        [key, time],
      );
    }
    let retryAfter = 0;
    for (const { key, free } of keys) {
      const { rows } = await tx.query(
        'select failures, last_failed_at from sign_in_failures where key = $1 for update',
        [key],
      );
      retryAfter = Math.max(retryAfter, waitSeconds(rows[0].failures, rows[0].last_failed_at, free, now));
    }
    if (retryAfter > 0) throw new Refusal(429, 'signInWait', { retryAfter });
    for (const { key } of keys) {
      await tx.query('update sign_in_failures set failures = failures + 1, last_failed_at = $2 where key = $1', [
        key,
        time,
      ]);
    }
  });
}

// Checks password against the signed-in account's own, or refuses with 403. A wrong password counts as a failed
// sign-in of the account's address, so a stolen session cannot guess the password faster than a sign-in can.
export async function confirmPassword({ db, now }, account, password) {
  if (typeof password !== 'string') throw new Refusal(400, 'body');
  const key = await saltedKey(db, now(), `sign-in:email:${account.email}`);
  await countAttempt(db, [{ key, free: FREE_FAILURES.email }], now());
  const { rows } = await db.query('select password_hash from accounts where id = $1', [account.id]);
  if (!(await verifyPassword(password, rows[0].password_hash))) throw new Refusal(403, 'password');
  await db.query('delete from sign_in_failures where key = $1', [key]);
}

async function signIn({ db, request, now }) {
  const { email, password } = credentials(await readBody(request));
  const emailKey = await saltedKey(db, now(), `sign-in:email:${email ?? ''}`);
  const ipKey = await saltedKey(db, now(), `sign-in:ip:${ipOf(request)}`);
  await countAttempt(
    db,
    [
      { key: emailKey, free: FREE_FAILURES.email },
      { key: ipKey, free: FREE_FAILURES.ip },
    ],
    now(),
  );
  const account = email
    ? (await db.query('select id, email, password_hash, verified_at from accounts where email = $1', [email])).rows[0]
    : undefined;
  const matches = await verifyPassword(password, account?.password_hash ?? (await noAccount()));
  if (!account || !matches) throw new Refusal(401, 'signIn');
  await db.query('delete from sign_in_failures where key = $1', [emailKey]);
  await db.query('update sign_in_failures set failures = greatest(failures - 1, 0) where key = $1', [ipKey]);
  await db.query('update accounts set active_at = $2, warned_at = null where id = $1', [
    account.id,
    now().toISOString(),
  ]);
  const token = await startSession(db, request, account.id, now());
  const response = json(200, { email: account.email, verified: account.verified_at !== null });
  response.headers.append('set-cookie', sessionCookie(token));
  return response;
}

async function signOut({ db, request }) {
  await readBody(request);
  await endSession(db, request);
  const response = json(204, null);
  response.headers.append('set-cookie', sessionCookie(null));
  return response;
}

async function readAccount({ db, request, now }) {
  const account = await signedInAccount(db, request, now());
  if (!account) throw new Refusal(401, 'signedOut');
  return json(200, { email: account.email, verified: account.verified });
}

async function listInvitations({ db, request, now }) {
  const account = await signedInAccount(db, request, now());
  if (!account) throw new Refusal(401, 'signedOut');
  const { rows } = await db.query('select id, t, d from events where owner_id = $1 order by created_at desc, id', [
    account.id,
  ]);
  return json(200, { invitations: rows.map((row) => ({ id: row.id, ...projectInvitation(row) })) });
}
