-- The account that owns each published invitation, and the key its party links derive from. Deleting the account
-- deletes the invitations it owns. link_key holds the management secret of an owned invitation, so the server
-- derives the personal links for a host who opens the tracker through the account. The guest-list links of an
-- invitation from before accounts derive from its management secret too, so claiming one keeps its links. Once the
-- management link stops being a credential for an owned invitation, link_key grants nothing but those links. An
-- invitation published before accounts has neither column. Both are nullable and new, so the deployed code keeps
-- working.
alter table events add column owner_id text references accounts (id) on delete cascade;
alter table events add column link_key text;
alter table events add constraint events_owner_link_key check ((owner_id is null) = (link_key is null));
create index events_owner_id on events (owner_id);
