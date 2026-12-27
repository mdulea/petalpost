create table action_counts (
  day date not null,
  action text not null,
  lang text not null check (lang in ('en', 'ro')),
  count int not null check (count > 0),
  primary key (day, action, lang)
);
