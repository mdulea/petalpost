create table accounts (
  id text primary key,
  email text not null unique,
  password_hash text not null,
  verified_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table sessions (
  token_hash text primary key,
  account_id text not null references accounts (id) on delete cascade,
  created_at timestamptz not null,
  expires_at timestamptz not null
);

create index sessions_account_id on sessions (account_id);

create table email_links (
  token_hash text primary key,
  account_id text not null references accounts (id) on delete cascade,
  purpose text not null check (purpose in ('verify')),
  expires_at timestamptz not null
);

create index email_links_account_id on email_links (account_id);

create table account_limits (
  key text not null,
  day date not null,
  count int not null check (count > 0),
  primary key (key, day)
);

create table sign_in_failures (
  key text primary key,
  failures int not null check (failures >= 0),
  last_failed_at timestamptz not null
);
