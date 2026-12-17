-- Practice lock and developer panel.
--
-- Practice (Read and Complete, Listen and Type) stays closed while the
-- passages are still being written. A developer can open it for everyone from the panel.
-- Developers are listed by email in public.developers; rows are added by hand
-- (SQL editor), never from the app. The email comes from the signed-in user's
-- JWT, which Supabase Auth issues after the provider has verified it.

create table if not exists public.developers (
  email text primary key check (email = lower(email))
);
alter table public.developers enable row level security;
-- No policies: nobody reads or writes this table through the API.

create table if not exists public.app_flags (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_flags enable row level security;
drop policy if exists "flags are public" on public.app_flags;
create policy "flags are public" on public.app_flags for select using (true);
insert into public.app_flags (key, value) values ('practice_open', 'false') on conflict (key) do nothing;

create or replace function public.is_developer()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.developers d
    where auth.uid() is not null and d.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.practice_open()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from public.app_flags where key = 'practice_open'), false);
$$;

-- Passages are readable only once practice is open, or by a developer.
drop policy if exists "live det items are public" on public.det_items;
create policy "live det items are public" on public.det_items for select
  using (status = 'live' and (public.practice_open() or public.is_developer()));

-- What the closed page may show anyone: counts only, no passage text.
create or replace function public.practice_progress()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'open', public.practice_open(),
    'passages', (select count(*) from det_items where kind = 'read_complete' and status = 'live'),
    'sentences', (select count(*) from det_items where kind = 'listen_type' and status = 'live'),
    'last_added', (select max(created_at) from det_items)
  );
$$;

create or replace function public.dev_set_practice_open(p_open boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into app_flags (key, value, updated_at) values ('practice_open', to_jsonb(p_open), now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return p_open;
end $$;

create or replace function public.dev_status()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  day_start timestamptz := date_trunc('day', now());
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return json_build_object(
    'now', now(),
    'practice_open', public.practice_open(),
    'det', json_build_object(
      'passages', (select count(*) from det_items where kind = 'read_complete' and status = 'live'),
      'sentences', (select count(*) from det_items where kind = 'listen_type' and status = 'live'),
      'hidden', (select count(*) from det_items where status = 'hidden'),
      'today', (select count(*) from det_items where created_at >= day_start),
      'last_added', (select max(created_at) from det_items),
      'by_day', coalesce((
        select json_agg(t order by t.day) from (
          select d::date as day,
            (select count(*) from det_items i where i.kind = 'read_complete' and i.created_at::date = d::date) as read,
            (select count(*) from det_items i where i.kind = 'listen_type' and i.created_at::date = d::date) as listen
          from generate_series(current_date - 13, current_date, interval '1 day') d
        ) t), '[]'::json),
      'recent', coalesce((
        select json_agg(t) from (
          select id, kind, title, left(body, 140) as body, topic, set_date, created_at
          from det_items order by id desc limit 6
        ) t), '[]'::json)
    ),
    'jobs', coalesce((
      select json_agg(t order by t.kind, t.status) from (
        select kind, status, count(*) as n from gen_jobs group by kind, status
      ) t), '[]'::json),
    'failures', coalesce((
      select json_agg(t) from (
        select kind, key, attempts, left(coalesce(error, ''), 200) as error, updated_at
        from gen_jobs where error is not null and status in ('failed', 'queued', 'review')
        order by updated_at desc limit 8
      ) t), '[]'::json),
    'runs', coalesce((
      select json_agg(t) from (
        select id, started_at, finished_at, model_calls, jobs_done, jobs_failed, note
        from gen_runs order by id desc limit 12
      ) t), '[]'::json),
    'calls_today', (select coalesce(sum(model_calls), 0) from gen_runs where started_at >= day_start),
    'runs_today', (select count(*) from gen_runs where started_at >= day_start),
    'last_work', (select max(finished_at) from gen_runs where jobs_done > 0),
    'words', json_build_object(
      'live', (select count(*) from lexemes where status = 'live'),
      'listed', (select count(distinct lemma) from official_list_items where pack_id like 'ox3000-%'),
      'requests', (select count(*) from gen_jobs where kind = 'word' and status = 'queued'),
      'reports', (select count(*) from entry_reports where created_at >= now() - interval '7 days')
    ),
    'packs', coalesce((
      select json_agg(t order by t.id) from (
        select p.id,
          (select count(*) from pack_items i where i.pack_id = p.id) as senses,
          (select count(*) from official_list_items o where o.pack_id = p.id) as listed
        from packs p where p.kind = 'official' and p.id like 'ox3000-%'
      ) t), '[]'::json),
    'learners', json_build_object(
      'accounts', (select count(*) from learners),
      'active_7d', (select count(distinct user_id) from review_log where reviewed_at >= now() - interval '7 days'),
      'reviews_7d', (select count(*) from review_log where reviewed_at >= now() - interval '7 days')
    )
  );
end $$;

revoke all on function public.dev_status() from public, anon;
revoke all on function public.dev_set_practice_open(boolean) from public, anon;
grant execute on function public.dev_status() to authenticated;
grant execute on function public.dev_set_practice_open(boolean) to authenticated;
grant execute on function public.is_developer() to anon, authenticated;
grant execute on function public.practice_open() to anon, authenticated;
grant execute on function public.practice_progress() to anon, authenticated;
