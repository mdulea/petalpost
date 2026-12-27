create table quota_salts (
  day date primary key,
  salt text not null default gen_random_uuid()::text
);

delete from creation_quota;
