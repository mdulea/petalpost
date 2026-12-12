-- A reply's answers to the host's custom questions in events.d. The column question_answers maps a question id to the guest's
-- answer of up to 100 characters, and holds only the questions the guest answered. Existing replies get an empty
-- object, so a reply saved before a question existed has no answer to it. The deployed code reads and writes the
-- same columns as before and leaves the new column at its default.
alter table responses add column question_answers jsonb not null default '{}';
