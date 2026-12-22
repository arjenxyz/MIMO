-- Which reading passages each signed-in learner has finished, so the level list can mark them
-- and the reading flow can skip them. Only adds a table; nothing else changes.
create table if not exists public.reading_done (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id bigint not null references public.det_items (id) on delete cascade,
  correct int not null default 0 check (correct >= 0),
  total int not null default 0 check (total >= 0 and total <= 100),
  done_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.reading_done enable row level security;

drop policy if exists "read own reading_done" on public.reading_done;
create policy "read own reading_done" on public.reading_done for select to authenticated using (user_id = auth.uid());
drop policy if exists "add own reading_done" on public.reading_done;
create policy "add own reading_done" on public.reading_done for insert to authenticated with check (user_id = auth.uid() and correct <= total);

grant select, insert on public.reading_done to authenticated;
