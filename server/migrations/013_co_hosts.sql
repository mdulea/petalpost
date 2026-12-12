-- Memberships follow the invitation and the account. Pending links store only a token hash.
create table co_hosts (
  event_id text not null references events (id) on delete cascade,
  account_id text not null references accounts (id) on delete cascade,
  primary key (event_id, account_id)
);

create index co_hosts_account_id on co_hosts (account_id);

create table co_host_invites (
  event_id text not null references events (id) on delete cascade,
  id text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  primary key (event_id, id)
);

-- A manual end closes guest access while the tracker keeps the invitation until deletion or retention.
alter table events add column ended_at timestamptz;

