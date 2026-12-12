// The retention route of server/api.js:
//
// GET /api/retention                       public; deletes expired events, parties and responses, and expired
//                                          accounts; {deleted, accounts, warned}: the counts of deleted invitations,
//                                          deleted accounts and warned accounts
//
// The event date is the latest date of an invitation's sub-events, or the invitation's date when no sub-event has one.
// A guest-list invitation expires at 23:59 Europe/Bucharest time on the day after its event date, and its id is
// recorded in ended_events so every link and the tracker can show "This invitation has ended" without event details.
// An open invitation expires RETENTION_DAYS days after the later of its event date and its last change; an open
// invitation without a date counts only from its last change.
// An unverified account is deleted UNVERIFIED_DAYS after its sign-up. An account is inactive INACTIVE_MONTHS after
// its active_at, which sign-up, sign-in and a password reset set. WARNING_DAYS before that, the account gets an email
// in its lang with the sign-in page link on siteOrigin of createApi, and warned_at records it; a warning that fails
// to send is tried again on the next run. The account is deleted once it is inactive and WARNING_DAYS have passed
// since the warning, and deleting it deletes its invitations. Vercel Cron calls /api/retention daily (vercel.json).
// The route takes no secret, because it deletes only what the next scheduled run deletes and repeating it changes
// nothing.
import { pagePath } from '../../public/js/i18n.js';
import { deliver, inactiveMail } from '../mail.js';
import { json } from './shared.js';

const RETENTION_DAYS = 90;
export const UNVERIFIED_DAYS = 7;
export const INACTIVE_MONTHS = 24;
export const WARNING_DAYS = 30;

export const routes = [{ pattern: /^\/api\/retention$/, methods: { GET: deleteExpired } }];

// SQL expression that casts expr to date only when it is a real YYYY-MM-DD calendar date, returning null otherwise
// so a malformed date on one row cannot abort retention for other invitations.
const safeDate = (expr) => `case
  when (${expr}) ~ '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$'
    and substr(${expr}, 1, 4)::int >= 1
    and (
      substr(${expr}, 6, 2) not in ('02', '04', '06', '09', '11')
      or (substr(${expr}, 6, 2) in ('04', '06', '09', '11') and substr(${expr}, 9, 2)::int <= 30)
      or (substr(${expr}, 6, 2) = '02' and (
        substr(${expr}, 9, 2)::int <= 28
        or (substr(${expr}, 9, 2)::int = 29 and (
          (substr(${expr}, 1, 4)::int % 4 = 0 and substr(${expr}, 1, 4)::int % 100 <> 0)
          or substr(${expr}, 1, 4)::int % 400 = 0
        ))
      ))
    )
  then (${expr})::date
end`;

async function deleteExpired(context) {
  const deleted = await deleteInvitations(context);
  return json(200, { deleted, ...(await expireAccounts(context)) });
}

// Deletes the unverified and inactive accounts and warns the accounts that become inactive within WARNING_DAYS.
async function expireAccounts({ db, request, mailer, now, siteOrigin }) {
  const time = now().toISOString();
  const inactiveSince = `active_at + make_interval(months => ${INACTIVE_MONTHS})`;
  const unverified = await db.query(
    `delete from accounts where verified_at is null and created_at <= $1::timestamptz - make_interval(days => $2)
     returning id`,
    [time, UNVERIFIED_DAYS],
  );
  const inactive = await db.query(
    `delete from accounts where ${inactiveSince} <= $1
     and warned_at is not null and warned_at <= $1::timestamptz - make_interval(days => $2) returning id`,
    [time, WARNING_DAYS],
  );
  const due = `warned_at is null and ${inactiveSince} <= $1::timestamptz + make_interval(days => $2)`;
  const { rows } = await db.query(`select id from accounts where ${due}`, [time, WARNING_DAYS]);
  const origin = siteOrigin ?? new URL(request.url).origin;
  let warned = 0;
  for (const { id } of rows) {
    // Recheck eligibility under a row lock. Overlapping runs skip this account and an interrupted
    // send leaves it eligible for another warning instead of starting the deletion clock.
    const sent = await db.transaction(async (tx) => {
      const [account] = (
        await tx.query(`select email, lang from accounts where ${due} and id = $3 for update skip locked`, [
          time,
          WARNING_DAYS,
          id,
        ])
      ).rows;
      if (!account) return false;
      const link = `${origin}${pagePath('sign-in', account.lang)}`;
      if (!(await deliver(mailer, { to: account.email, ...inactiveMail(account.lang, link, WARNING_DAYS) })))
        return false;
      await tx.query('update accounts set warned_at = $2 where id = $1', [id, now().toISOString()]);
      return true;
    });
    if (sent) warned += 1;
  }
  return { accounts: unverified.rows.length + inactive.rows.length, warned };
}

// Deletes the expired invitations and gives their count.
async function deleteInvitations({ db, now }) {
  const timestamp = now().toISOString();
  const { rows } = await db.query(
    `with dated as (
       select id, d->>'mode' as mode, updated_at, coalesce(
         (select max(${safeDate("s->>'date'")}) from jsonb_array_elements(coalesce(d->'subEvents', '[]')) s),
         ${safeDate("d->>'date'")}
       ) as event_date
       from events
     ),
     deleted as (
       delete from events e
       using dated
       where e.id = dated.id and case
         when dated.mode = 'guestList' and dated.event_date is not null
           then $2::timestamptz >= ((dated.event_date + 1) + time '23:59') at time zone 'Europe/Bucharest'
         else greatest(dated.event_date, (dated.updated_at at time zone 'utc')::date) < ($2::timestamptz at time zone 'utc')::date - $1::int
       end
       returning e.id, dated.mode
     ),
     recorded as (
       insert into ended_events (id)
       select id from deleted where mode = 'guestList'
       on conflict (id) do nothing
     )
     select count(*)::int as deleted from deleted`,
    [RETENTION_DAYS, timestamp],
  );
  return rows[0].deleted;
}
