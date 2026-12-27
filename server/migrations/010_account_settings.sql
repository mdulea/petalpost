alter table email_links drop constraint email_links_purpose_check;
alter table email_links add constraint email_links_purpose_check check (purpose in ('verify', 'reset', 'email'));
alter table email_links add column new_email text;
alter table email_links add constraint email_links_new_email check ((purpose = 'email') = (new_email is not null));
alter table accounts add column lang text not null default 'en' check (lang in ('en', 'ro'));
alter table accounts add column active_at timestamptz not null default now();
update accounts set active_at = updated_at;
alter table accounts add column warned_at timestamptz;
