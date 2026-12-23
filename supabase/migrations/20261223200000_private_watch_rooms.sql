-- Private watch rooms: a member makes a room with a name, invites people, and watches with only them.
-- When its owner leaves, the room row is deleted and everything in it goes with it (cascade): people, videos, messages.
-- The big #watch-together room is the row 'main' and works as before.

alter table public.watch_room drop constraint if exists watch_room_id_check;
alter table public.watch_room
  add column if not exists owner_id uuid references auth.users(id) on delete cascade,
  add column if not exists name text not null default '' check (char_length(name) <= 40),
  -- Everyone in the room may play, pause and choose, not only the owner.
  add column if not exists shared boolean not null default false,
  add column if not exists created_at timestamptz not null default now();
alter table public.watch_room drop constraint if exists watch_room_kind;
alter table public.watch_room add constraint watch_room_kind check ((id = 'main' and owner_id is null) or (id ~ '^[0-9a-f]{32}$' and owner_id is not null and name <> ''));
-- One open room per person.
create unique index if not exists watch_room_owner_idx on public.watch_room (owner_id);

alter table public.watch_items add column if not exists room_id text not null default 'main' references public.watch_room(id) on delete cascade;
drop index if exists public.watch_items_open_idx;
create unique index watch_items_open_idx on public.watch_items (room_id, yt_id) where status in ('suggested', 'queued', 'playing');

-- A number as key: live "deleted" notes carry only the key, and must not say who was in a room with whom.
create table if not exists public.watch_members (
  id bigint generated always as identity primary key,
  room_id text not null references public.watch_room(id) on delete cascade check (room_id <> 'main'),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'joined', 'declined')),
  created_at timestamptz not null default now(),
  unique (room_id, user_id)
);
create index if not exists watch_members_user_idx on public.watch_members (user_id);
create table if not exists public.watch_messages (
  id bigint generated always as identity primary key,
  room_id text not null references public.watch_room(id) on delete cascade check (room_id <> 'main'),
  author_id uuid references auth.users(id) on delete cascade,
  author_name text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists watch_messages_room_idx on public.watch_messages (room_id, id desc);
-- When the owner was last here. Its own table, so that this small sign of life isn't sent to every page.
create table if not exists public.watch_seen (
  room_id text primary key references public.watch_room(id) on delete cascade,
  at timestamptz not null default now()
);

create or replace function public.watch_in(p_room text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p_room = 'main' then public.watch_open()
    else exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = auth.uid() and m.status = 'joined') end;
$$;
-- May see that the room exists: the people in it, and the people it waits for.
create or replace function public.watch_knows(p_room text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p_room = 'main' then public.watch_open()
    else exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = auth.uid() and m.status <> 'declined') end;
$$;
create or replace function public.watch_can_host(p_room text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p_room = 'main' then public.chat_can_moderate() and public.watch_open()
    else exists (select 1 from public.watch_room r where r.id = p_room and (r.owner_id = auth.uid() or (r.shared and public.watch_in(p_room)))) end;
$$;

alter table public.watch_members enable row level security;
alter table public.watch_messages enable row level security;
alter table public.watch_seen enable row level security;
drop policy if exists "members read watch items" on public.watch_items;
create policy "members read watch items" on public.watch_items for select to authenticated using (public.watch_in(room_id));
drop policy if exists "members read watch room" on public.watch_room;
create policy "members read watch room" on public.watch_room for select to authenticated using (public.watch_knows(id));
drop policy if exists "people in the room" on public.watch_members;
create policy "people in the room" on public.watch_members for select to authenticated using (user_id = (select auth.uid()) or public.watch_in(room_id));
drop policy if exists "messages in the room" on public.watch_messages;
create policy "messages in the room" on public.watch_messages for select to authenticated using (public.watch_in(room_id));
revoke all on public.watch_members, public.watch_messages, public.watch_seen from anon, authenticated;
grant select on public.watch_members, public.watch_messages to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.watch_members; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.watch_messages; exception when duplicate_object then null; end;
end $$;

-- The functions below are the ones from before, now for the room their video is in.
drop function if exists public.watch_ended(bigint), public.watch_start(bigint), public.watch_next_item(), public.watch_host(), public.watch_suggest(uuid, text, text, text);

create or replace function public.watch_host(p_room text)
returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_room is null then raise exception 'no video' using errcode = 'P0001'; end if;
  if not coalesce(public.watch_can_host(p_room), false) then raise exception 'not allowed' using errcode = '42501'; end if;
  return auth.uid();
end $$;

create or replace function public.watch_start(p_room text, p_item bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v public.watch_items; v_old bigint;
begin
  select item_id into v_old from public.watch_room where id = p_room for update;
  update public.watch_items set status = 'played', played_at = now() where room_id = p_room and status = 'playing' and id is distinct from p_item;
  if p_item is null then
    update public.watch_room set item_id = null, playing = false, position = 0, rate = 1, at = now() where id = p_room;
    return;
  end if;
  update public.watch_items set status = 'playing', played_at = now() where id = p_item and room_id = p_room returning * into v;
  if v.id is null then raise exception 'no video' using errcode = 'P0001'; end if;
  update public.watch_room set item_id = v.id, playing = true, position = 0, rate = 1, at = now(), next_at = null, next_note = '' where id = p_room;
  if v_old is distinct from v.id and p_room <> 'main' then
    insert into public.watch_messages (room_id, author_name, body) values (p_room, 'MIMO', left('Now playing: ' || v.title, 500));
  elsif v_old is distinct from v.id then
    insert into public.chat_messages (channel, author_name, body, embed)
    values ('watch-together', 'MIMO', 'Now playing: ' || v.title, jsonb_build_object('kind', 'watch', 'title', v.title, 'words', to_jsonb(v.words)));
  end if;
end $$;

create or replace function public.watch_next_item(p_room text)
returns bigint language sql stable security definer set search_path = public as $$
  select i.id from public.watch_items i left join public.watch_votes v on v.item_id = i.id
  where i.room_id = p_room and i.status = 'queued' group by i.id order by count(v.user_id) desc, i.created_at, i.id limit 1;
$$;

create or replace function public.watch_suggest(p_user uuid, p_yt text, p_title text, p_author text, p_room text default 'main')
returns bigint language plpgsql security definer set search_path = public as $$
declare
  c public.chat_channels;
  v_dev boolean;
  v_mod boolean;
  v_name text;
  v_title text := left(btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')), 200);
  v_id bigint;
  v_private boolean := coalesce(p_room, '') <> 'main';
begin
  if not exists (select 1 from auth.users u where u.id = p_user and (u.banned_until is null or u.banned_until < now())) then raise exception 'sign in' using errcode = '42501'; end if;
  if exists (select 1 from public.chat_timeouts t where t.user_id = p_user and t.until > now()) then raise exception 'muted' using errcode = 'P0001'; end if;
  v_dev := exists (select 1 from auth.users u join public.developers d on d.email = lower(coalesce(u.email, '')) where u.id = p_user);
  v_mod := v_dev or exists (select 1 from public.chat_member_roles m join public.chat_roles r on r.id = m.role_id where m.user_id = p_user and r.can_moderate);
  select * into c from public.chat_channels where id = 'watch-together';
  if c.id is null or c.archived
     or (not v_dev and exists (select 1 from unnest(array[c.read_role, c.write_role]) x where x is not null
         and not exists (select 1 from public.chat_member_roles m where m.user_id = p_user and m.role_id = x))) then
    raise exception 'bad channel' using errcode = 'P0001';
  end if;
  if v_private and not exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = p_user and m.status = 'joined') then
    raise exception 'no room' using errcode = 'P0001';
  end if;
  if v_title = '' then raise exception 'no video' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_title) or public.chat_text_bad(p_author) then raise exception 'not suitable' using errcode = 'P0001'; end if;
  if exists (select 1 from public.watch_items where room_id = p_room and yt_id = p_yt and status in ('suggested', 'queued', 'playing')) then raise exception 'in the list' using errcode = 'P0001'; end if;
  if not v_mod and not v_private and (select count(*) from public.watch_items where room_id = p_room and suggested_by = p_user and status = 'suggested') >= 3 then raise exception 'three videos' using errcode = 'P0001'; end if;
  if (select count(*) from public.watch_items where room_id = p_room and status in ('suggested', 'queued')) >= (case when v_private then 50 else 100 end) then raise exception 'list full' using errcode = 'P0001'; end if;
  select i.name into v_name from public.chat_identity(p_user) i;
  insert into public.watch_items (room_id, yt_id, title, author, suggested_by, suggested_name, status)
  values (p_room, p_yt, v_title, left(btrim(coalesce(p_author, '')), 120), p_user, coalesce(v_name, 'Member'), case when v_mod or v_private then 'queued' else 'suggested' end)
  returning id into v_id;
  -- No votes in a private room: the list is short, and a vote would only say who is in there.
  if not v_private then insert into public.watch_votes (item_id, user_id) values (v_id, p_user); end if;
  return v_id;
exception when unique_violation then
  raise exception 'in the list' using errcode = 'P0001';
end $$;

create or replace function public.watch_vote(p_id bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer();
begin
  if not public.watch_open() or not exists (select 1 from public.watch_items where id = p_id and room_id = 'main' and status in ('suggested', 'queued')) then raise exception 'no video' using errcode = 'P0001'; end if;
  delete from public.watch_votes where item_id = p_id and user_id = uid;
  if found then return false; end if;
  insert into public.watch_votes (item_id, user_id) values (p_id, uid) on conflict do nothing;
  return true;
end $$;

create or replace function public.watch_remove(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  delete from public.watch_items where id = p_id and status <> 'playing'
    and ((suggested_by = auth.uid() and (status = 'suggested' or (status = 'queued' and room_id <> 'main' and public.watch_in(room_id)))) or public.watch_can_host(room_id));
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end $$;

create or replace function public.watch_approve(p_id bigint, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.watch_host((select room_id from public.watch_items where id = p_id));
  update public.watch_items set status = case when p_on then 'queued' else 'suggested' end where id = p_id and status in ('suggested', 'queued');
  if not found then raise exception 'no video' using errcode = 'P0001'; end if;
end $$;

create or replace function public.watch_words(p_id bigint, p_words text[])
returns void language plpgsql security definer set search_path = public as $$
declare v text[];
begin
  perform public.watch_host((select room_id from public.watch_items where id = p_id));
  select coalesce(array_agg(w order by i), '{}') into v from (
    select lower(btrim(x)) w, min(i) i from unnest(coalesce(p_words, '{}')) with ordinality t(x, i) where btrim(coalesce(x, '')) <> '' group by 1 order by 2 limit 8) s;
  if exists (select 1 from unnest(v) w where char_length(w) > 40 or public.chat_text_bad(w)) then raise exception 'bad words' using errcode = 'P0001'; end if;
  update public.watch_items set words = v where id = p_id;
  if not found then raise exception 'no video' using errcode = 'P0001'; end if;
end $$;

create or replace function public.watch_play(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_room text := (select room_id from public.watch_items where id = p_id);
begin
  perform public.watch_host(v_room);
  if exists (select 1 from public.watch_items a join public.watch_items b on b.room_id = a.room_id and b.yt_id = a.yt_id and b.id <> a.id
             where a.id = p_id and a.status = 'played' and b.status in ('suggested', 'queued')) then
    raise exception 'in the list' using errcode = 'P0001';
  end if;
  perform public.watch_start(v_room, p_id);
end $$;

create or replace function public.watch_control(p_item bigint, p_action text, p_value double precision default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.watch_room; v_pos double precision; v_len double precision; v_room text := (select room_id from public.watch_items where id = p_item);
begin
  perform public.watch_host(v_room);
  select * into r from public.watch_room where id = v_room for update;
  if r.item_id is null or r.item_id is distinct from p_item then raise exception 'no video' using errcode = 'P0001'; end if;
  select duration into v_len from public.watch_items where id = r.item_id;
  v_pos := public.watch_position(r);
  if p_action = 'play' then r.playing := true;
  elsif p_action = 'pause' then r.playing := false;
  elsif p_action = 'seek' and p_value is not null and p_value between 0 and 86400 then v_pos := p_value;
  elsif p_action = 'rate' and p_value in (0.5, 0.75, 1, 1.25) then r.rate := p_value;
  else raise exception 'bad action' using errcode = 'P0001';
  end if;
  update public.watch_room set playing = r.playing, rate = r.rate, position = least(v_pos, coalesce(v_len, v_pos)), at = now() where id = v_room;
end $$;

create or replace function public.watch_skip(p_item bigint, p_stop boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare v bigint; v_room text := (select room_id from public.watch_items where id = p_item);
begin
  perform public.watch_host(v_room);
  select item_id into v from public.watch_room where id = v_room for update;
  if v is distinct from p_item then return; end if;
  perform public.watch_start(v_room, case when p_stop then null else public.watch_next_item(v_room) end);
end $$;

create or replace function public.watch_length(p_item bigint, p_seconds double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.watch_host((select room_id from public.watch_items where id = p_item));
  update public.watch_items set duration = p_seconds where id = p_item and duration is null and p_seconds between 1 and 86400;
end $$;

create or replace function public.watch_ended(p_item bigint)
returns void language plpgsql security definer set search_path = public as $$
declare r public.watch_room; v_len double precision; v_room text := (select room_id from public.watch_items where id = p_item);
begin
  if not public.watch_in(v_room) then return; end if;
  select * into r from public.watch_room where id = v_room for update;
  if r.item_id is null or r.item_id is distinct from p_item or not r.playing then return; end if;
  select duration into v_len from public.watch_items where id = r.item_id;
  if v_len is null or public.watch_position(r) < v_len - 1 then return; end if;
  perform public.watch_start(v_room, public.watch_next_item(v_room));
end $$;

create or replace function public.watch_schedule(p_at timestamptz, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.watch_host('main');
  if p_at is not null and (p_at < now() or p_at > now() + interval '60 days') then raise exception 'bad time' using errcode = 'P0001'; end if;
  if public.chat_text_bad(p_note) then raise exception 'kind words' using errcode = 'P0001'; end if;
  update public.watch_room set next_at = p_at, next_note = case when p_at is null then '' else left(btrim(coalesce(p_note, '')), 120) end where id = 'main';
end $$;

-- Private rooms.

-- Internal: rooms whose owner has been gone for 3 minutes are deleted with everything in them.
create or replace function public.watch_sweep()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.watch_room r where r.id <> 'main'
    and not exists (select 1 from public.watch_seen s where s.room_id = r.id and s.at > now() - interval '3 minutes');
end $$;

create or replace function public.watch_create(p_name text, p_shared boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.chat_writer();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_id text := replace(gen_random_uuid()::text, '-', '');
begin
  if not public.watch_open() then raise exception 'bad channel' using errcode = 'P0001'; end if;
  if char_length(v_name) not between 2 and 40 then raise exception 'room name' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_name) then raise exception 'kind words' using errcode = 'P0001'; end if;
  perform public.watch_sweep();
  -- One room at a time.
  delete from public.watch_members where user_id = uid and status = 'joined' and room_id in (select id from public.watch_room where owner_id is distinct from uid);
  insert into public.watch_room (id, owner_id, name, shared) values (v_id, uid, v_name, coalesce(p_shared, false));
  insert into public.watch_seen (room_id) values (v_id);
  insert into public.watch_members (room_id, user_id, status) values (v_id, uid, 'joined');
  return v_id;
exception when unique_violation then
  raise exception 'one room' using errcode = 'P0001';
end $$;

create or replace function public.watch_invite(p_room text, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer();
begin
  perform 1 from public.watch_room where id = p_room and owner_id = uid for update;
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_user is null or p_user = uid
     or not exists (select 1 from auth.users u where u.id = p_user and (u.banned_until is null or u.banned_until <= now()))
     or public.dm_blocked(uid, p_user) or exists (select 1 from public.dm_settings s where s.user_id = p_user and not s.allow)
     -- "No, thanks" counts for as long as the room is open.
     or exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = p_user and m.status = 'declined') then
    raise exception 'not available' using errcode = 'P0001';
  end if;
  if (select count(*) from public.watch_members where room_id = p_room and status <> 'declined') >= 10 then raise exception 'room full' using errcode = 'P0001'; end if;
  insert into public.watch_members (room_id, user_id) values (p_room, p_user) on conflict (room_id, user_id) do nothing;
end $$;

create or replace function public.watch_answer(p_room text, p_yes boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v_owner uuid;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  select r.owner_id into v_owner from public.watch_room r join public.watch_members m on m.room_id = r.id and m.user_id = uid and m.status = 'invited' where r.id = p_room;
  if v_owner is null then raise exception 'no room' using errcode = 'P0001'; end if;
  if not coalesce(p_yes, false) then
    update public.watch_members set status = 'declined' where room_id = p_room and user_id = uid;
    return;
  end if;
  if public.dm_blocked(uid, v_owner) then raise exception 'not available' using errcode = 'P0001'; end if;
  if exists (select 1 from public.watch_room where owner_id = uid) then raise exception 'one room' using errcode = 'P0001'; end if;
  delete from public.watch_members where user_id = uid and status = 'joined' and room_id <> p_room;
  update public.watch_members set status = 'joined' where room_id = p_room and user_id = uid;
end $$;

-- The owner leaves: the room is gone for everybody, with all that is in it. Someone else leaves: only they are gone.
create or replace function public.watch_leave(p_room text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  delete from public.watch_room where id = p_room and id <> 'main' and owner_id = auth.uid();
  if not found then delete from public.watch_members where room_id = p_room and user_id = auth.uid(); end if;
end $$;

create or replace function public.watch_kick(p_room text, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.watch_room where id = p_room and owner_id = auth.uid()) or p_user = auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.watch_members where room_id = p_room and user_id = p_user and status <> 'declined';
end $$;

create or replace function public.watch_share(p_room text, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.watch_room set shared = coalesce(p_on, false) where id = p_room and owner_id = auth.uid();
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
end $$;

-- The owner's page says "still here" while MIMO's community page is open.
create or replace function public.watch_ping(p_room text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.watch_seen s set at = now() from public.watch_room r where r.id = s.room_id and s.room_id = p_room and r.owner_id = auth.uid();
  return found;
end $$;

create or replace function public.watch_say(p_room text, p_body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v_body text := btrim(coalesce(p_body, '')); v_name text; v_id bigint;
begin
  if p_room is null or p_room = 'main' or not public.watch_in(p_room) then raise exception 'no room' using errcode = 'P0001'; end if;
  if char_length(v_body) not between 1 and 500 then raise exception 'length' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if (select count(*) from public.watch_messages where room_id = p_room and author_id = uid and created_at > now() - interval '20 seconds') >= 8 then raise exception 'slow down' using errcode = 'P0001'; end if;
  select i.name into v_name from public.chat_identity(uid) i;
  insert into public.watch_messages (room_id, author_id, author_name, body) values (p_room, uid, coalesce(v_name, 'Member'), v_body) returning id into v_id;
  return v_id;
end $$;

create or replace function public.watch_unsay(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.watch_messages m where m.id = p_id and (m.author_id = auth.uid() or exists (select 1 from public.watch_room r where r.id = m.room_id and r.owner_id = auth.uid()));
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end $$;

-- A report keeps a copy of that one message, because the room itself can be gone a minute later.
create or replace function public.watch_report(p_id bigint, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v public.watch_messages;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  select * into v from public.watch_messages where id = p_id and author_id is not null and public.watch_in(room_id);
  if v.id is null then raise exception 'no message' using errcode = 'P0001'; end if;
  if (select count(*) from public.chat_reports where reporter_id = uid and created_at > now() - interval '1 hour') >= 20 then raise exception 'slow down' using errcode = 'P0001'; end if;
  insert into public.chat_reports (message_body, channel, reported_user, reported_name, reporter_id, reason)
  values (v.body, 'private watch room', v.author_id, v.author_name, uid, left(coalesce(nullif(btrim(p_reason), ''), 'Other'), 300));
end $$;

revoke all on function public.watch_in(text), public.watch_knows(text), public.watch_can_host(text), public.watch_host(text), public.watch_start(text, bigint), public.watch_next_item(text),
  public.watch_suggest(uuid, text, text, text, text), public.watch_ended(bigint), public.watch_sweep(), public.watch_create(text, boolean), public.watch_invite(text, uuid), public.watch_answer(text, boolean),
  public.watch_leave(text), public.watch_kick(text, uuid), public.watch_share(text, boolean), public.watch_ping(text), public.watch_say(text, text), public.watch_unsay(bigint), public.watch_report(bigint, text)
  from public, anon, authenticated;
grant execute on function public.watch_in(text), public.watch_knows(text), public.watch_can_host(text), public.watch_ended(bigint), public.watch_create(text, boolean), public.watch_invite(text, uuid), public.watch_answer(text, boolean),
  public.watch_leave(text), public.watch_kick(text, uuid), public.watch_share(text, boolean), public.watch_ping(text), public.watch_say(text, text), public.watch_unsay(bigint), public.watch_report(bigint, text)
  to authenticated;
grant execute on function public.watch_suggest(uuid, text, text, text, text) to service_role;

-- Every minute; and once a day the scheduler's own log of old runs of this job is cleaned.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('mimo-watch-sweep', '* * * * *', 'select public.watch_sweep()');
    perform cron.schedule('mimo-watch-sweep-log', '17 3 * * *', $c$delete from cron.job_run_details where jobid in (select jobid from cron.job where jobname like 'mimo-watch-sweep%') and start_time < now() - interval '1 day'$c$);
  end if;
end $$;
