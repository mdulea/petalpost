-- The invitation drafts that signed-in hosts keep in their account. Each draft has one owning account, and deleting
-- the account deletes its drafts. event_id names the published invitation whose unpublished changes the draft holds,
-- and event_version is the version of that invitation the changes start from; a draft of a new invitation has
-- neither. An account has at most one draft of each invitation, and deleting the invitation deletes its drafts. d holds
-- the editor's invitation fields in the shape that publishing takes. The table is new, so the deployed code keeps
-- working.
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
