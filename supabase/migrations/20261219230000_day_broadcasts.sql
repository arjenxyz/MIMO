-- The developer can show a national day's window to everyone who has MIMO open right now.
-- Only additions: two new tables, one function, and the first table in the realtime publication.

create table if not exists public.day_broadcasts (
  id bigint generated always as identity primary key,
  day_id text not null,
  moment boolean not null default false,
  sent_at timestamptz not null default now()
);

-- Who sent what, and when. Only developers can read it.
create table if not exists public.day_broadcast_log (
  id bigint generated always as identity primary key,
  broadcast_id bigint references public.day_broadcasts (id),
  day_id text not null,
  moment boolean not null,
  sent_by uuid,
  sent_email text,
  sent_at timestamptz not null default now()
);

alter table public.day_broadcasts enable row level security;
alter table public.day_broadcast_log enable row level security;

-- Open pages hear a new row as it arrives; older rows are of no use to anyone.
drop policy if exists "recent broadcasts" on public.day_broadcasts;
create policy "recent broadcasts" on public.day_broadcasts
  for select to anon, authenticated
  using (sent_at > now() - interval '2 minutes');

drop policy if exists "developers read the log" on public.day_broadcast_log;
create policy "developers read the log" on public.day_broadcast_log
  for select to authenticated
  using (public.is_developer());

create or replace function public.broadcast_special_day(p_day text, p_moment boolean default false)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  last_at timestamptz;
  row_id bigint;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_day not in ('yilbasi', '12-mart', '18-mart', '23-nisan', '1-mayis', '19-mayis', '15-temmuz', '30-agustos', '29-ekim', '10-kasim', '24-kasim') then
    raise exception 'unknown day';
  end if;
  if p_moment and p_day <> '10-kasim' then
    raise exception 'the minute is only for 10-kasim';
  end if;

  -- One at a time: a minute between broadcasts.
  perform pg_advisory_xact_lock(hashtext('day_broadcasts'));
  select max(sent_at) into last_at from public.day_broadcasts;
  if last_at is not null and last_at > now() - interval '60 seconds' then
    raise exception 'wait %', ceil(extract(epoch from (last_at + interval '60 seconds' - now())))::int;
  end if;

  insert into public.day_broadcasts (day_id, moment) values (p_day, p_moment) returning id into row_id;
  insert into public.day_broadcast_log (broadcast_id, day_id, moment, sent_by, sent_email)
    values (row_id, p_day, p_moment, auth.uid(), lower(coalesce(auth.jwt() ->> 'email', '')));
  return json_build_object('id', row_id, 'sent_at', now());
end;
$$;

revoke all on function public.broadcast_special_day(text, boolean) from public, anon;
grant execute on function public.broadcast_special_day(text, boolean) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'day_broadcasts'
  ) then
    alter publication supabase_realtime add table public.day_broadcasts;
  end if;
end $$;
