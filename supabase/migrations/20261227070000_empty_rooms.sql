-- A watch room lives while someone is inside. When the last one goes, a countdown of one minute starts, and everyone sees it
-- in the channel list. Someone comes back: the countdown stops. Nobody comes: the room is deleted with everything in it.
-- (Before, a room lived as long as its admin had The Dock open somewhere, even when nobody was in it.)

-- The pages that have a room open now. Only the functions below use it.
create table if not exists public.watch_here (
  room_id text not null references public.watch_room (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  page text not null check (char_length(page) between 4 and 20),
  at timestamptz not null default now(),
  primary key (room_id, user_id, page)
);
alter table public.watch_here enable row level security;
revoke all on public.watch_here from anon, authenticated;

-- The rooms with nobody inside, since when.
create table if not exists public.watch_empty (
  room_id text primary key references public.watch_room (id) on delete cascade,
  since timestamptz not null default now()
);
alter table public.watch_empty enable row level security;
revoke all on public.watch_empty from anon, authenticated;
grant select on public.watch_empty to authenticated;
drop policy if exists "empty rooms" on public.watch_empty;
create policy "empty rooms" on public.watch_empty for select to authenticated using (public.watch_knows(room_id));
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'watch_empty') then
    alter publication supabase_realtime add table public.watch_empty;
  end if;
end $$;

-- How many people have the room open. A page says it every 20 seconds; in the background a browser lets it only once a minute.
create or replace function public.watch_inside(p_room text)
returns integer language sql stable security definer set search_path = public as $$
  select count(distinct h.user_id)::integer from public.watch_here h
  join public.watch_members m on m.room_id = h.room_id and m.user_id = h.user_id and m.status = 'joined'
  where h.room_id = p_room and h.at > now() - interval '90 seconds';
$$;

create or replace function public.watch_mark(p_room text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.watch_empty (room_id)
  select r.id from public.watch_room r where r.id = p_room and r.id <> 'main' and r.created_at < now() - interval '10 seconds' and public.watch_inside(r.id) = 0
  on conflict do nothing;
end $$;

-- "I am in this room" (now and then), and "I am gone". False: the room is closed.
create or replace function public.watch_here(p_room text, p_page text, p_in boolean default true)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_room is null or p_room = 'main' then return false; end if;
  if p_in then
    if not public.watch_in(p_room) then return false; end if;
    delete from public.watch_here where room_id = p_room and at < now() - interval '90 seconds';
    insert into public.watch_here (room_id, user_id, page) values (p_room, uid, left(p_page, 20))
    on conflict (room_id, user_id, page) do update set at = now();
    delete from public.watch_empty where room_id = p_room;
    return true;
  end if;
  delete from public.watch_here where room_id = p_room and user_id = uid and page = left(p_page, 20);
  perform public.watch_mark(p_room);
  return true;
exception when foreign_key_violation then
  -- It was deleted in this moment.
  return false;
end $$;

-- The minute is over: whoever sees the countdown asks for it, and the server looks for itself.
create or replace function public.watch_expire(p_room text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  perform 1 from public.watch_room where id = p_room and id <> 'main' for update;
  if not found then return true; end if;
  delete from public.watch_room r where r.id = p_room and public.watch_inside(r.id) = 0
    and exists (select 1 from public.watch_empty e where e.room_id = r.id and e.since <= now() - interval '60 seconds');
  return found;
end $$;

-- Every minute, for the rooms nobody looks at.
create or replace function public.watch_sweep()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.watch_room r using public.watch_empty e
  where e.room_id = r.id and r.id <> 'main' and e.since <= now() - interval '60 seconds' and public.watch_inside(r.id) = 0;
  perform public.watch_mark(r.id) from public.watch_room r where r.id <> 'main';
end $$;

-- How many people are inside each room, and in how many seconds an empty one is deleted.
drop function if exists public.watch_counts();
create function public.watch_counts()
returns table (room_id text, people integer, closes_in integer) language plpgsql volatile security definer set search_path = public as $$
declare v text[];
begin
  v := array(select r.id from public.watch_room r where r.id <> 'main' and public.watch_knows(r.id) order by r.created_at desc limit 50);
  perform public.watch_mark(i) from unnest(v) i;
  return query select i, public.watch_inside(i), (select greatest(0, ceil(60 - extract(epoch from now() - e.since)))::integer from public.watch_empty e where e.room_id = i)
  from unnest(v) with ordinality u(i, n) order by n;
end $$;

-- Pages that were open before this change only know this one.
create or replace function public.watch_ping(p_room text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.watch_room where id = p_room and owner_id = auth.uid()) then return false; end if;
  return public.watch_here(p_room, 'old-page', true);
end $$;

revoke all on function public.watch_inside(text), public.watch_mark(text), public.watch_here(text, text, boolean), public.watch_expire(text), public.watch_sweep(), public.watch_counts(), public.watch_ping(text) from public, anon, authenticated;
grant execute on function public.watch_here(text, text, boolean), public.watch_expire(text), public.watch_counts(), public.watch_ping(text) to authenticated;
