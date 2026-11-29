-- Password reset and email change links, the account's email language and its activity for retention. An email link
-- may now reset the password, or confirm new_email as the account's new address. lang is the language of the emails
-- that the account gets without a page asking, such as the inactivity warning. active_at is the last sign-in, sign-up
-- or password reset, and warned_at the time of the inactivity warning since then. Every new column is nullable or
-- has a default, and the wider check still allows 'verify', so the deployed code keeps working.
alter table email_links drop constraint email_links_purpose_check;
alter table email_links add constraint email_links_purpose_check check (purpose in ('verify', 'reset', 'email'));
alter table email_links add column new_email text;
alter table email_links add constraint email_links_new_email check ((purpose = 'email') = (new_email is not null));
alter table accounts add column lang text not null default 'en' check (lang in ('en', 'ro'));
alter table accounts add column active_at timestamptz not null default now();
update accounts set active_at = updated_at;
alter table accounts add column warned_at timestamptz;
