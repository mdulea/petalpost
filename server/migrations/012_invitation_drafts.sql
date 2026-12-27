create table drafts (
  id text primary key,
  account_id text not null references accounts (id) on delete cascade,
  event_id text references events (id) on delete cascade,
  event_version int check (event_version > 0),
  t text not null,
  d jsonb not null,
  updated_at timestamptz not null,
  unique (account_id, event_id),
  check ((event_id is null) = (event_version is null))
);

create index drafts_account_updated on drafts (account_id, updated_at desc);

create index drafts_event_id on drafts (event_id);
