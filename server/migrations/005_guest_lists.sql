create table seating_tables (
  id text primary key,
  event_id text not null references events (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  capacity int not null check (capacity >= 1),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index seating_tables_event_id on seating_tables (event_id);

create table parties (
  id text primary key,
  event_id text not null references events (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  lang text not null check (lang in ('en', 'ro')),
  default_seats int not null check (default_seats between 1 and 20),
  sub_events jsonb not null default '[]',
  secret_hash text not null,
  view_hash text not null,
  revoked boolean not null default false,
  first_opened_at timestamptz,
  last_opened_at timestamptz,
  table_id text references seating_tables (id) on delete set null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index parties_event_id on parties (event_id);

create index parties_table_id on parties (table_id);

alter table responses add column party_id text unique references parties (id) on delete cascade;

alter table responses add column answers jsonb not null default '{}';

alter table responses add column meals jsonb not null default '{}';

alter table responses alter column secret_hash drop not null;

alter table responses add constraint responses_link check ((party_id is null) = (secret_hash is not null));

alter table responses drop constraint responses_check;

alter table responses add constraint responses_party_size check (
  (attending and party_size between 1 and (case when party_id is null then 10 else 20 end))
  or (not attending and party_size = 0)
);

create table passkeys (
  id text primary key,
  event_id text not null references events (id) on delete cascade,
  public_key text not null,
  sign_count bigint not null default 0,
  created_at timestamptz not null default now()
);

create index passkeys_event_id on passkeys (event_id);

create table passkey_challenges (
  challenge text primary key,
  event_id text references events (id) on delete cascade,
  expires_at timestamptz not null
);

create table access_tokens (
  token_hash text primary key,
  event_id text not null references events (id) on delete cascade,
  expires_at timestamptz not null
);
