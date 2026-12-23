-- Watch rooms that are open to every member. The room admin chooses this when they make the room.
-- Before they go in, members see its name, its admin and how many people are inside: not who, and no messages.
-- Everything else is as in a private room, and it is deleted the same way.

alter table public.watch_room add column if not exists open boolean not null default false check (not open or id <> 'main');
-- 'removed': taken out by the admin. An open room would let them walk straight back in.
alter table public.watch_members drop constraint if exists watch_members_status_check;
alter table public.watch_members add constraint watch_members_status_check check (status in ('invited', 'joined', 'declined', 'removed'));

create or replace function public.watch_max(p_room text)
returns integer language sql stable security definer set search_path = public as $$
  select case when r.open then 30 else 10 end from public.watch_room r where r.id = p_room;
$$;

create or replace function public.watch_knows(p_room text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p_room = 'main' then public.watch_open()
    else exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = auth.uid() and m.status in ('invited', 'joined'))
      or (public.watch_open() and exists (select 1 from public.watch_room r where r.id = p_room and r.open and not public.dm_blocked(auth.uid(), r.owner_id))) end;
$$;

-- How many people are in each open room.
create or replace function public.watch_counts()
returns table (room_id text, people integer) language sql stable security definer set search_path = public as $$
  select r.id, (select count(*)::integer from public.watch_members m where m.room_id = r.id and m.status = 'joined')
  from public.watch_room r where r.open and public.watch_knows(r.id) order by r.created_at desc limit 50;
$$;

drop function if exists public.watch_create(text, boolean);
create or replace function public.watch_create(p_name text, p_shared boolean default false, p_open boolean default false)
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
  insert into public.watch_room (id, owner_id, name, shared, open) values (v_id, uid, v_name, coalesce(p_shared, false), coalesce(p_open, false));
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
     or public.dm_blocked(uid, p_user)
     -- "No, thanks" counts for as long as the room is open.
     or exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = p_user and m.status = 'declined') then
    raise exception 'not available' using errcode = 'P0001';
  end if;
  if (select count(*) from public.watch_members where room_id = p_room and status in ('invited', 'joined')) >= public.watch_max(p_room) then raise exception 'room full' using errcode = 'P0001'; end if;
  insert into public.watch_members (room_id, user_id) values (p_room, p_user) on conflict (room_id, user_id) do update set status = 'invited' where watch_members.status = 'removed';
end $$;

-- Internal: let someone in, after the caller has checked that they may come.
create or replace function public.watch_admit(p_room text, p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.watch_members where room_id = p_room and user_id = p_user and status = 'joined') then return p_room; end if;
  if exists (select 1 from public.watch_room where owner_id = p_user) then raise exception 'one room' using errcode = 'P0001'; end if;
  if (select count(*) from public.watch_members where room_id = p_room and status in ('invited', 'joined') and user_id <> p_user) >= public.watch_max(p_room) then raise exception 'room full' using errcode = 'P0001'; end if;
  delete from public.watch_members where user_id = p_user and status = 'joined';
  insert into public.watch_members (room_id, user_id, status) values (p_room, p_user, 'joined') on conflict (room_id, user_id) do update set status = 'joined';
  return p_room;
end $$;

create or replace function public.watch_join(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v_code text := regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'); r public.watch_room;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if not public.watch_open() then raise exception 'bad channel' using errcode = 'P0001'; end if;
  select w.* into r from public.watch_room w join public.watch_seen s on s.room_id = w.id where s.code = v_code for update of w;
  -- A blocked person gets the same answer as for a wrong code.
  if r.id is null or public.dm_blocked(uid, r.owner_id) then raise exception 'bad code' using errcode = 'P0001'; end if;
  return public.watch_admit(r.id, uid);
end $$;

create or replace function public.watch_enter(p_room text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  perform 1 from public.watch_room where id = p_room and open for update;
  if not found or not public.watch_knows(p_room) then raise exception 'no room' using errcode = 'P0001'; end if;
  if exists (select 1 from public.watch_members where room_id = p_room and user_id = uid and status = 'removed') then raise exception 'not available' using errcode = 'P0001'; end if;
  return public.watch_admit(p_room, uid);
end $$;

create or replace function public.watch_kick(p_room text, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.watch_room where id = p_room and owner_id = auth.uid()) or p_user = auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
  -- An invitation is just taken back.
  delete from public.watch_members where room_id = p_room and user_id = p_user and status = 'invited';
  update public.watch_members set status = 'removed' where room_id = p_room and user_id = p_user and status = 'joined';
  if found then update public.watch_seen set code = public.watch_new_code() where room_id = p_room; end if;
end $$;

-- Every member sees an open room, so a moderator can close it. Private rooms are out of their reach.
alter table public.admin_actions drop constraint if exists admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check check (action in ('delete', 'ban', 'unban', 'email_ban', 'email_unban', 'mute', 'unmute', 'pin', 'unpin',
  'delete_message', 'close_report', 'ticket_close', 'channel', 'role', 'role_give', 'role_take', 'settings', 'delete_dm', 'watch_close'));
create or replace function public.watch_close(p_room text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.watch_room; v_name text;
begin
  if auth.uid() is null or not public.chat_can_moderate() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.watch_room where id = p_room and open returning * into r;
  if r.id is null then raise exception 'no room' using errcode = 'P0001'; end if;
  select i.name into v_name from public.chat_identity(r.owner_id) i;
  perform public.log_admin('watch_close', r.owner_id, v_name);
end $$;

revoke all on function public.watch_max(text), public.watch_counts(), public.watch_create(text, boolean, boolean), public.watch_admit(text, uuid), public.watch_enter(text), public.watch_close(text) from public, anon, authenticated;
grant execute on function public.watch_counts(), public.watch_create(text, boolean, boolean), public.watch_enter(text), public.watch_close(text) to authenticated;
