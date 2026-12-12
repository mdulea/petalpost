-- Host accounts with an email address and a password, their sign-in sessions and email links, and the counters of
-- the account rate limits. Tokens and links are stored only as sha256 hex hashes, and passwords only as Argon2id
-- hashes in PHC string format with their parameters. No existing table changes, so the deployed code keeps working.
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

-- purpose names what the link does; only email verification exists so far.
create table email_links (
  token_hash text primary key,
  account_id text not null references accounts (id) on delete cascade,
  purpose text not null check (purpose in ('verify')),
  expires_at timestamptz not null
);

create index email_links_account_id on email_links (account_id);

-- key is the action and a sha256 hex hash of today's quota salt with an IP address or an account id; day is the
-- UTC date. Rows of earlier days are deleted with their salt.
create table account_limits (
  key text not null,
  day date not null,
  count int not null check (count > 0),
  primary key (key, day)
);

-- key hashes today's quota salt with an email address or an IP address, so failed sign-ins count the same whether
-- or not the address has an account.
create table sign_in_failures (
  key text primary key,
  failures int not null check (failures >= 0),
  last_failed_at timestamptz not null
);
