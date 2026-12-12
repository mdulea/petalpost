-- Drops the tables of the removed passkey sign-in. No code has read or written them since the redesign deployed, and
-- nothing references them, so the deployed code keeps working.
drop table passkeys;
drop table passkey_challenges;
drop table access_tokens;
