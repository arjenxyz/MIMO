-- Live game: a removed player stays out of that room, by device and by nickname,
-- until the board lets them back in. Only the live_* tables from the last migration change.

alter table public.live_players add column if not exists device text check (char_length(device) <= 64);
alter table public.live_players add column if not exists banned boolean not null default false;

-- A removed player's name can be used again once they are let back in.
alter table public.live_players drop constraint if exists live_players_room_id_nick_key_key;
create unique index if not exists live_players_room_nick_idx on public.live_players (room_id, nick_key) where not kicked;

drop function if exists public.live_join(text, text);

-- Join with the code, a nickname and the phone's own random id.
create or replace function public.live_join(p_code text, p_nick text, p_device text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_room live_rooms;
  v_nick text := regexp_replace(btrim(coalesce(p_nick, '')), '\s+', ' ', 'g');
  v_device text := nullif(left(btrim(coalesce(p_device, '')), 64), '');
  v_problem text;
  v_player live_players;
begin
  select * into v_room from live_rooms
  where code = btrim(coalesce(p_code, '')) and state <> 'done' and created_at > now() - interval '8 hours'
  order by created_at desc limit 1;
  if not found then raise exception 'no_room' using errcode = 'P0002'; end if;
  if exists (select 1 from live_players where room_id = v_room.id and banned
             and ((v_device is not null and device = v_device) or nick_key = public.live_nick_key(v_nick))) then
    raise exception 'banned' using errcode = '42501';
  end if;
  if v_room.locked then raise exception 'locked' using errcode = 'P0001'; end if;
  v_problem := public.live_nick_problem(v_nick);
  if v_problem is not null then raise exception 'nick_%', v_problem using errcode = '22023'; end if;
  if (select count(*) from live_players where room_id = v_room.id and not kicked) >= 100 then
    raise exception 'full' using errcode = 'P0001';
  end if;
  if exists (select 1 from live_players where room_id = v_room.id and not kicked and nick_key = public.live_nick_key(v_nick)) then
    raise exception 'nick_taken' using errcode = '23505';
  end if;
  insert into live_players (room_id, nick, nick_key, device)
  values (v_room.id, v_nick, public.live_nick_key(v_nick), v_device) returning * into v_player;
  return jsonb_build_object('room', v_room.id, 'player', v_player.id, 'token', v_player.token, 'nick', v_player.nick);
end $$;

-- The board's actions, now with unban.
create or replace function public.live_host(p_room uuid, p_key uuid, p_action text, p_player uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_room live_rooms;
  v_total int;
begin
  select * into v_room from live_rooms where id = p_room and host_key = p_key for update;
  if not found then raise exception 'not the host' using errcode = '42501'; end if;
  v_total := jsonb_array_length(v_room.questions);
  if p_action in ('start', 'next') then
    if v_room.q_index + 1 >= v_total then
      update live_rooms set state = 'done', updated_at = now() where id = p_room;
    else
      update live_rooms set state = 'question', q_index = v_room.q_index + 1, q_started_at = now(), updated_at = now() where id = p_room;
    end if;
  elsif p_action = 'reveal' and v_room.state = 'question' then
    update live_rooms set state = 'reveal', updated_at = now() where id = p_room;
  elsif p_action = 'board' and v_room.state in ('reveal', 'question') then
    update live_rooms set state = 'board', updated_at = now() where id = p_room;
  elsif p_action = 'end' then
    update live_rooms set state = 'done', updated_at = now() where id = p_room;
  elsif p_action = 'kick' and p_player is not null then
    update live_players set kicked = true, banned = true where id = p_player and room_id = p_room;
  elsif p_action = 'unban' and p_player is not null then
    update live_players set banned = false where id = p_player and room_id = p_room;
  elsif p_action in ('lock', 'unlock') then
    update live_rooms set locked = (p_action = 'lock'), updated_at = now() where id = p_room;
  end if;
  return public.live_view(p_room) || jsonb_build_object(
    'banned', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nick', nick) order by joined_at), '[]'::jsonb)
               from live_players where room_id = p_room and banned));
end $$;

-- The board's view: the room plus the removed players it can let back in.
create or replace function public.live_host_view(p_room uuid, p_key uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from live_rooms where id = p_room and host_key = p_key) then
    raise exception 'not the host' using errcode = '42501';
  end if;
  return public.live_view(p_room) || jsonb_build_object(
    'banned', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nick', nick) order by joined_at), '[]'::jsonb)
               from live_players where room_id = p_room and banned));
end $$;

grant execute on function public.live_join(text, text, text), public.live_host_view(uuid, uuid) to anon, authenticated;
