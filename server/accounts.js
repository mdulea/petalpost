// Host accounts: email addresses, sign-in sessions and the session cookie. server/routes/account.js uses it, and each
// later route that needs the signed-in host calls signedInAccount.
//
// A session token is 32 random bytes in base64url. The database keeps only its sha256 hash, and the browser keeps
// the token in the SESSION_COOKIE cookie: __Host- prefixed, HttpOnly, Secure, SameSite=Lax, for SESSION_DAYS days.
// Every time is the now() of createApi, so the checks move the clock.
import { randomBytes } from 'node:crypto';
import { SECRET_PATTERN } from '../public/js/rsvp.js';
import { hash } from './routes/shared.js';

export const SESSION_COOKIE = '__Host-session';
export const SESSION_DAYS = 30;
export const DAY_MS = 24 * 60 * 60 * 1000;

// The trimmed, lower-case address, or null when text is not an email address of at most 254 characters.
export function normalizeEmail(text) {
  if (typeof text !== 'string') return null;
  const email = text.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

// The session token of the request's cookie, or null.
export function sessionToken(request) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === SESSION_COOKIE && SECRET_PATTERN.test(value ?? '')) return value;
  }
  return null;
}

// The Set-Cookie value that stores token, or that removes the cookie when token is null.
export const sessionCookie = (token) =>
  `${SESSION_COOKIE}=${token ?? ''}; Path=/; Max-Age=${token ? (SESSION_DAYS * DAY_MS) / 1000 : 0}; HttpOnly; Secure; SameSite=Lax`;

// The account {id, email, verified} of the request's unexpired session, or null.
export async function signedInAccount(db, request, now) {
  const token = sessionToken(request);
  if (!token) return null;
  const { rows } = await db.query(
    `select a.id, a.email, a.verified_at from sessions s join accounts a on a.id = s.account_id
     where s.token_hash = $1 and s.expires_at > $2`,
    [hash(token), now.toISOString()],
  );
  return rows[0] ? { id: rows[0].id, email: rows[0].email, verified: rows[0].verified_at !== null } : null;
}

// Stores a new session for the account and gives its token. The request's earlier session, if any, ends, so every
// sign-in issues a new token, and the account's expired sessions are deleted.
export async function startSession(db, request, accountId, now) {
  const token = randomBytes(32).toString('base64url');
  const earlier = sessionToken(request);
  await db.transaction(async (tx) => {
    if (earlier) await tx.query('delete from sessions where token_hash = $1', [hash(earlier)]);
    await tx.query('delete from sessions where account_id = $1 and expires_at <= $2', [accountId, now.toISOString()]);
    await tx.query('insert into sessions (token_hash, account_id, created_at, expires_at) values ($1, $2, $3, $4)', [
      hash(token),
      accountId,
      now.toISOString(),
      new Date(now.getTime() + SESSION_DAYS * DAY_MS).toISOString(),
    ]);
  });
  return token;
}

// Ends the request's session, if any.
export async function endSession(db, request) {
  const token = sessionToken(request);
  if (token) await db.query('delete from sessions where token_hash = $1', [hash(token)]);
}

// The UTC date of now as YYYY-MM-DD.
export const utcDay = (now) => now.toISOString().slice(0, 10);

// The sha256 hex hash of the day's quota salt and text. Hashing with a salt that is deleted later keeps an IP
// address or an email address from being tested against the stored keys afterwards.
export async function saltedKey(db, now, text) {
  const day = utcDay(now);
  await db.query('insert into quota_salts (day) values ($1) on conflict (day) do nothing', [day]);
  const { rows } = await db.query(
    `select encode(sha256(convert_to(salt || $2, 'UTF8')), 'hex') as key from quota_salts where day = $1`,
    [day, text],
  );
  return rows[0].key;
}

// Adds 1 to today's count of key in account_limits and gives the new count. Earlier days' counts are deleted.
export async function countToday(db, now, key) {
  const day = utcDay(now);
  await db.query('delete from account_limits where day < $1', [day]);
  const { rows } = await db.query(
    `insert into account_limits (key, day, count) values ($1, $2, 1)
     on conflict (key, day) do update set count = account_limits.count + 1 returning count`,
    [key, day],
  );
  return rows[0].count;
}
