-- The MIMO bot: posts a card in #updates when a new version goes live.
-- Only additions: three columns on announcements. Old posts stay as they are (written by a person).

alter table public.announcements
  add column if not exists author_kind text not null default 'person' check (author_kind in ('person', 'bot')),
  add column if not exists embed jsonb,
  add column if not exists release_key text;

-- One post per release, even if two servers try at once. Empty keys (people's posts) don't count.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'announcements_release_key_key') then
    alter table public.announcements add constraint announcements_release_key_key unique (release_key);
  end if;
end $$;
