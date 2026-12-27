alter table events add column owner_id text references accounts (id) on delete cascade;
alter table events add column link_key text;
alter table events add constraint events_owner_link_key check ((owner_id is null) = (link_key is null));
create index events_owner_id on events (owner_id);
