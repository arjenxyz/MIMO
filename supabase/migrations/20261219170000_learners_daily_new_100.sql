-- Settings offer up to 100 new words a day, but the database stopped at 50, so a
-- signed-in learner's choice of 75 or 100 was not saved. Only the check changes; no data does.
alter table public.learners drop constraint if exists learners_daily_new_check;
alter table public.learners add constraint learners_daily_new_check check (daily_new between 0 and 100);
