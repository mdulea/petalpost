alter table events add column wishes_visible boolean not null default false;

create table wishes (
  event_id text not null references events (id) on delete cascade,
  id text not null,
  browser_hash text not null,
  name text not null,
  text text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (event_id, id)
);

create index wishes_by_browser on wishes (event_id, browser_hash);
