import { pagePath } from '../../public/js/i18n.js';
import { deliver, inactiveMail } from '../mail.js';
import { json } from './shared.js';

const RETENTION_DAYS = 90;
export const UNVERIFIED_DAYS = 7;
export const INACTIVE_MONTHS = 24;
export const WARNING_DAYS = 30;

export const routes = [{ pattern: /^\/api\/retention$/, methods: { GET: deleteExpired } }];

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
