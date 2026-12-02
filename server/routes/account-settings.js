// The password reset and account settings routes of server/api.js:
//
// POST /api/account/reset-request          public; {email, lang} emails a reset link when the address has an account,
//                                          and else the sign-up page link; 202 {} in every case, also for an invalid
//                                          address
// POST /api/account/reset                  public; {token, password} sets the password of the link's account and ends
//                                          every session of it; 200 {}
// POST /api/account/password               session; {current, password} sets a new password and ends every other
//                                          session and every reset link of the account; 200 {}
// POST /api/account/sign-out-everywhere    session; {} ends every session of the account and removes the cookie; 204
// POST /api/account/email                  session; {email, password, lang} emails a link to the new address that
//                                          makes it the account's address once opened through /api/account/verify;
//                                          202 {}, also when the address has an account, which gets no email
// GET  /api/account/export                 session; the attachment EXPORT_FILE with {exportedAt, account,
//                                          invitations, coHostedInvitations, drafts}; owned invitations include
//                                          parties, replies and wishes. The export contains no secret or hash.
// POST /api/account/delete                 session; {password} deletes the account, and the database deletes its
//                                          sessions, links, invitations and their parties, replies and wishes with it;
//                                          removes the cookie; 204
//
// A route that asks for the current password checks it with confirmPassword of account.js.
// A reset link is ${origin}/reset-password.html#token=<token>, or the Romanian page for lang ro. It works once, for
// LINK_MINUTES of account.js, and only its hash is stored. Opening it also confirms the address, and counts as
// activity for retention.js.
// Limits: RESENDS_PER_DAY of account.js email change links per account, RESETS_PER_DAY.email reset requests per email
// address, counted the same whether or not the address has an account, and RESETS_PER_DAY.ip per IP address, each UTC
// day. Both kinds of address get an email, so the answer takes similar time either way, as a sign-up does.
import { normalizeLang } from '../../public/js/i18n.js';
import { SECRET_PATTERN } from '../../public/js/rsvp.js';
import { countToday, normalizeEmail, saltedKey, sessionCookie, sessionToken, signedInAccount } from '../accounts.js';
import { listAccountInvitations, projectInvitation } from '../invitations.js';
import { deliver, emailChangeMail, noAccountMail, resetMail } from '../mail.js';
import { hashPassword, passwordProblem } from '../passwords.js';
import { confirmPassword, ipOf, pageUrl, RESENDS_PER_DAY, sendLink } from './account.js';
import { hash, json, readBody, Refusal } from './shared.js';

export const RESETS_PER_DAY = { email: 5, ip: 20 };
export const EXPORT_FILE = 'petalpost-account.json';

export const routes = [
  { pattern: /^\/api\/account\/reset-request$/, methods: { POST: requestReset } },
  { pattern: /^\/api\/account\/reset$/, methods: { POST: resetPassword } },
  { pattern: /^\/api\/account\/password$/, methods: { POST: changePassword } },
  { pattern: /^\/api\/account\/sign-out-everywhere$/, methods: { POST: signOutEverywhere } },
  { pattern: /^\/api\/account\/email$/, methods: { POST: changeEmail } },
  { pattern: /^\/api\/account\/export$/, methods: { GET: exportAccount } },
  { pattern: /^\/api\/account\/delete$/, methods: { POST: deleteAccount } },
];

// The signed-in account {id, email, verified}, or a 401 Refusal.
async function requireAccount({ db, request, now }) {
  const account = await signedInAccount(db, request, now());
  if (!account) throw new Refusal(401, 'signedOut');
  return account;
}

// A 204 response that removes the session cookie.
function signedOut() {
  const response = json(204, null);
  response.headers.append('set-cookie', sessionCookie(null));
  return response;
}

// Adds 1 to today's count of the salted text and reports whether the new count exceeds limit.
async function countExceeds(db, now, text, limit) {
  return (await countToday(db, now, await saltedKey(db, now, text))) > limit;
}

async function requestReset(context) {
  const { db, request, now } = context;
  const body = await readBody(request);
  if (typeof body.email !== 'string') throw new Refusal(400, 'body');
  const email = normalizeEmail(body.email);
  const ipOver = await countExceeds(db, now(), `reset:ip:${ipOf(request)}`, RESETS_PER_DAY.ip);
  const emailOver = email !== null && (await countExceeds(db, now(), `reset:email:${email}`, RESETS_PER_DAY.email));
  if (ipOver || emailOver) throw new Refusal(429, 'resendLimit');
  if (!email) return json(202, {});
  const lang = normalizeLang(body.lang);
  const account = (await db.query('select id, email from accounts where email = $1', [email])).rows[0];
  if (account) await sendLink(context, account, { purpose: 'reset', page: 'reset-password', lang, mail: resetMail });
  else await deliver(context.mailer, { to: email, ...noAccountMail(lang, pageUrl(request, 'sign-up', lang)) });
  return json(202, {});
}

async function resetPassword({ db, request, now }) {
  const { token, password } = await readBody(request);
  if (typeof password !== 'string') throw new Refusal(400, 'body');
  if (typeof token !== 'string' || !SECRET_PATTERN.test(token)) throw new Refusal(400, 'resetLink');
  const problem = passwordProblem(password);
  if (problem) throw new Refusal(400, problem);
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const { rows } = await tx.query(
      "delete from email_links where token_hash = $1 and purpose = 'reset' returning account_id, expires_at",
      [hash(token)],
    );
    if (!rows[0] || new Date(rows[0].expires_at) <= now()) throw new Refusal(400, 'resetLink');
    await tx.query(
      `update accounts set password_hash = $2, verified_at = coalesce(verified_at, $3), active_at = $3,
       warned_at = null, updated_at = $3 where id = $1`,
      [rows[0].account_id, passwordHash, now().toISOString()],
    );
    await tx.query('delete from sessions where account_id = $1', [rows[0].account_id]);
    return json(200, {});
  });
}

async function changePassword(context) {
  const { db, request, now } = context;
  const { current, password } = await readBody(request);
  const account = await requireAccount(context);
  if (typeof password !== 'string') throw new Refusal(400, 'body');
  const problem = passwordProblem(password);
  if (problem) throw new Refusal(400, problem);
  await confirmPassword(context, account, current);
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    await tx.query('update accounts set password_hash = $2, updated_at = $3 where id = $1', [
      account.id,
      passwordHash,
      now().toISOString(),
    ]);
    await tx.query('delete from sessions where account_id = $1 and token_hash <> $2', [
      account.id,
      hash(sessionToken(request)),
    ]);
    await tx.query("delete from email_links where account_id = $1 and purpose = 'reset'", [account.id]);
  });
  return json(200, {});
}

async function signOutEverywhere(context) {
  await readBody(context.request);
  const account = await requireAccount(context);
  await context.db.query('delete from sessions where account_id = $1', [account.id]);
  return signedOut();
}

async function changeEmail(context) {
  const { db, request, now } = context;
  const body = await readBody(request);
  const account = await requireAccount(context);
  if (typeof body.email !== 'string') throw new Refusal(400, 'body');
  const email = normalizeEmail(body.email);
  if (!email) throw new Refusal(400, 'email');
  await confirmPassword(context, account, body.password);
  if ((await countToday(db, now(), `email-change:${account.id}`)) > RESENDS_PER_DAY) {
    throw new Refusal(429, 'resendLimit');
  }
  const taken = (await db.query('select 1 from accounts where email = $1', [email])).rows[0];
  if (!taken) {
    const lang = normalizeLang(body.lang);
    await sendLink(context, account, {
      purpose: 'email',
      page: 'verify-email',
      lang,
      mail: emailChangeMail,
      newEmail: email,
    });
  }
  return json(202, {});
}

async function exportAccount(context) {
  const { db, now } = context;
  const { id } = await requireAccount(context);
  const [account, invitations, parties, replies, wishes, drafts, accessible] = await Promise.all([
    db.query('select email, verified_at, lang, created_at from accounts where id = $1', [id]),
    db.query(
      'select id, t, d, created_at, updated_at, wishes_visible from events where owner_id = $1 order by created_at, id',
      [id],
    ),
    db.query(
      `select p.id, p.event_id, p.name, p.lang, p.default_seats, p.sub_events, p.revoked, p.first_opened_at,
       p.last_opened_at, p.created_at, p.updated_at
       from parties p join events e on e.id = p.event_id where e.owner_id = $1 order by p.created_at, p.id`,
      [id],
    ),
    db.query(
      `select r.id, r.event_id, r.party_id, r.name, r.attending, r.party_size, r.answers, r.meals, r.note,
       r.created_at, r.updated_at
       from responses r join events e on e.id = r.event_id where e.owner_id = $1 order by r.created_at, r.id`,
      [id],
    ),
    db.query(
      `select w.id, w.event_id, w.name, w.text, w.hidden, w.created_at
       from wishes w join events e on e.id = w.event_id where e.owner_id = $1 order by w.created_at desc, w.id`,
      [id],
    ),
    db.query('select id, t, d, event_id, updated_at from drafts where account_id = $1 order by updated_at, id', [id]),
    listAccountInvitations(db, id),
  ]);
  const isoTime = (value) => (value === null ? null : new Date(value).toISOString());
  const ofEvent = (rows, eventId) => rows.filter((row) => row.event_id === eventId);
  const [row] = account.rows;
  const body = {
    exportedAt: now().toISOString(),
    account: {
      email: row.email,
      verified: row.verified_at !== null,
      lang: row.lang,
      createdAt: isoTime(row.created_at),
    },
    invitations: invitations.rows.map((event) => ({
      id: event.id,
      t: event.t,
      d: event.d,
      createdAt: isoTime(event.created_at),
      updatedAt: isoTime(event.updated_at),
      wishesVisible: event.wishes_visible,
      wishes: ofEvent(wishes.rows, event.id).map(({ id, name, text, hidden, created_at }) => ({
        id,
        name,
        text,
        hidden,
        createdAt: isoTime(created_at),
      })),
      parties: ofEvent(parties.rows, event.id).map((p) => ({
        id: p.id,
        name: p.name,
        lang: p.lang,
        defaultSeats: p.default_seats,
        subEvents: p.sub_events,
        revoked: p.revoked,
        firstOpenedAt: isoTime(p.first_opened_at),
        lastOpenedAt: isoTime(p.last_opened_at),
        createdAt: isoTime(p.created_at),
        updatedAt: isoTime(p.updated_at),
      })),
      replies: ofEvent(replies.rows, event.id).map((r) => ({
        id: r.id,
        partyId: r.party_id,
        name: r.name,
        attending: r.attending,
        partySize: r.party_size,
        answers: r.answers,
        meals: r.meals,
        note: r.note,
        createdAt: isoTime(r.created_at),
        updatedAt: isoTime(r.updated_at),
      })),
    })),
    coHostedInvitations: accessible
      .filter((row) => !row.is_owner)
      .map((row) => ({ id: row.id, ...projectInvitation(row) })),
    drafts: drafts.rows.map((draft) => ({
      id: draft.id,
      t: draft.t,
      d: draft.d,
      eventId: draft.event_id,
      updatedAt: isoTime(draft.updated_at),
    })),
  };
  const response = json(200, body);
  response.headers.set('content-disposition', `attachment; filename="${EXPORT_FILE}"`);
  return response;
}

async function deleteAccount(context) {
  const { password } = await readBody(context.request);
  const account = await requireAccount(context);
  await confirmPassword(context, account, password);
  await context.db.query('delete from accounts where id = $1', [account.id]);
  return signedOut();
}
