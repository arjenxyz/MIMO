-- A code whose game has finished now says so ('ended') instead of 'no_room'.
-- Same as live_join in 20261219110000_live_room_limit.sql otherwise.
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
  order by created_at desc limit 1
  for update; -- one join at a time per room, so the limit holds
  if not found then
    if exists (select 1 from live_rooms where code = btrim(coalesce(p_code, '')) and state = 'done' and created_at > now() - interval '8 hours') then
      raise exception 'ended' using errcode = 'P0001';
    end if;
    raise exception 'no_room' using errcode = 'P0002';
  end if;
  if exists (select 1 from live_players where room_id = v_room.id and banned
             and ((v_device is not null and device = v_device) or nick_key = public.live_nick_key(v_nick))) then
    raise exception 'banned' using errcode = '42501';
  end if;
  if v_room.locked then raise exception 'locked' using errcode = 'P0001'; end if;
  v_problem := public.live_nick_problem(v_nick);
  if v_problem is not null then raise exception 'nick_%', v_problem using errcode = '22023'; end if;
  if (select count(*) from live_players where room_id = v_room.id and not kicked) >= 60 then
    raise exception 'full' using errcode = 'P0001';
  end if;
  if exists (select 1 from live_players where room_id = v_room.id and not kicked and nick_key = public.live_nick_key(v_nick)) then
    raise exception 'nick_taken' using errcode = '23505';
  end if;
  insert into live_players (room_id, nick, nick_key, device)
  values (v_room.id, v_nick, public.live_nick_key(v_nick), v_device) returning * into v_player;
  return jsonb_build_object('room', v_room.id, 'player', v_player.id, 'token', v_player.token, 'nick', v_player.nick);
end $$;
