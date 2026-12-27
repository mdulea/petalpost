alter table responses add column note text not null default '' check (char_length(note) <= 300);
