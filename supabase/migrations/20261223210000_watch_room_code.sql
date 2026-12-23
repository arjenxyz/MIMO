-- Private watch rooms: join with a code. Whoever has the code may come in; only the room admin can read it.
-- It is deleted with the room, and it changes when someone is taken out, so that they can't come straight back.

-- Eight characters without look-alikes (no I, L, O, 0, 1): about 850 billion codes, so guessing is hopeless.
create or replace function public.watch_new_code()
returns text language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', get_byte(b, i) % 31 + 1, 1), '')
  from (select uuid_send(gen_random_uuid()) b) x, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) i;
$$;
alter table public.watch_seen add column if not exists code text not null default public.watch_new_code();
create unique index if not exists watch_seen_code_idx on public.watch_seen (code);

create or replace function public.watch_code(p_room text)
returns text language sql stable security definer set search_path = public as $$
  select s.code from public.watch_seen s join public.watch_room r on r.id = s.room_id where r.id = p_room and r.owner_id = auth.uid();
$$;

create or replace function public.watch_join(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v_code text := regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'); r public.watch_room;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if not public.watch_open() then raise exception 'bad channel' using errcode = 'P0001'; end if;
  select w.* into r from public.watch_room w join public.watch_seen s on s.room_id = w.id where s.code = v_code for update of w;
  -- A blocked person gets the same answer as for a wrong code.
  if r.id is null or public.dm_blocked(uid, r.owner_id) then raise exception 'bad code' using errcode = 'P0001'; end if;
  if r.owner_id = uid or exists (select 1 from public.watch_members where room_id = r.id and user_id = uid and status = 'joined') then return r.id; end if;
  if exists (select 1 from public.watch_room where owner_id = uid) then raise exception 'one room' using errcode = 'P0001'; end if;
  if (select count(*) from public.watch_members where room_id = r.id and status <> 'declined' and user_id <> uid) >= 10 then raise exception 'room full' using errcode = 'P0001'; end if;
  delete from public.watch_members where user_id = uid and status = 'joined';
  insert into public.watch_members (room_id, user_id, status) values (r.id, uid, 'joined') on conflict (room_id, user_id) do update set status = 'joined';
  return r.id;
end $$;

create or replace function public.watch_kick(p_room text, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.watch_room where id = p_room and owner_id = auth.uid()) or p_user = auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.watch_members where room_id = p_room and user_id = p_user and status <> 'declined';
  if found then update public.watch_seen set code = public.watch_new_code() where room_id = p_room; end if;
end $$;

-- As before, without the old "nobody may write to me" setting: its switch went away with direct messages,
-- so those members could never be invited. A block still stops an invitation.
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
  if (select count(*) from public.watch_members where room_id = p_room and status <> 'declined') >= 10 then raise exception 'room full' using errcode = 'P0001'; end if;
  insert into public.watch_members (room_id, user_id) values (p_room, p_user) on conflict (room_id, user_id) do nothing;
end $$;

revoke all on function public.watch_new_code(), public.watch_code(text), public.watch_join(text) from public, anon, authenticated;
grant execute on function public.watch_code(text), public.watch_join(text) to authenticated;
