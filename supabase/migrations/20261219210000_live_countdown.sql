-- A short "get ready" countdown before the first question.
-- Start sets the first question's clock a few seconds ahead, so every screen
-- counts down from the same server time and the first question's timer starts
-- after the countdown. During the countdown no answer is taken and the board
-- can't skip ahead. A second press of Start no longer jumps to question 2.

create or replace function public.live_host(p_room uuid, p_key uuid, p_action text, p_player uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_room live_rooms;
  v_total int;
begin
  select * into v_room from live_rooms where id = p_room and host_key = p_key for update;
  if not found then raise exception 'not the host' using errcode = '42501'; end if;
  if public.live_expire(v_room) then
    return public.live_view(p_room);
  end if;
  if p_action = 'away' then
    -- The board's tab is going. If it doesn't come back within a few seconds (a reload does), the game ends.
    update live_rooms set host_seen = now() - interval '82 seconds' where id = p_room;
    return null;
  end if;
  update live_rooms set host_seen = now() where id = p_room;
  v_total := jsonb_array_length(v_room.questions);
  -- Nothing moves on while the first question is still counting down.
  if p_action in ('start', 'next', 'reveal', 'board') and v_room.state = 'question' and v_room.q_started_at > now() then
    p_action := 'wait';
  end if;
  if p_action = 'start' and v_room.state <> 'lobby' then
    p_action := 'wait';
  end if;
  if p_action = 'start' and v_total > 0 then
    update live_rooms set state = 'question', q_index = 0, q_started_at = now() + interval '4 seconds', updated_at = now() where id = p_room;
  elsif p_action in ('start', 'next') then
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
    update live_rooms set state = 'done', ended_reason = coalesce(ended_reason, 'host_ended'), updated_at = now() where id = p_room;
  elsif p_action = 'kick' and p_player is not null then
    update live_players set kicked = true, banned = true where id = p_player and room_id = p_room;
  elsif p_action = 'unban' and p_player is not null then
    update live_players set banned = false where id = p_player and room_id = p_room;
  elsif p_action in ('lock', 'unlock') then
    update live_rooms set locked = (p_action = 'lock'), updated_at = now() where id = p_room;
  end if;
  perform public.live_bot_tick(p_room);
  return public.live_view(p_room) || jsonb_build_object(
    'banned', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nick', nick) order by joined_at), '[]'::jsonb)
               from live_players where room_id = p_room and banned));
end $$;

create or replace function public.live_answer(p_player uuid, p_token uuid, p_q int, p_choice int)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_player live_players;
  v_room live_rooms;
  v_ms int;
  v_right boolean;
  v_points int := 0;
begin
  select * into v_player from live_players where id = p_player and token = p_token;
  if not found or v_player.kicked then raise exception 'not in the room' using errcode = '42501'; end if;
  select * into v_room from live_rooms where id = v_player.room_id;
  if public.live_expire(v_room) then raise exception 'closed' using errcode = 'P0001'; end if;
  if v_room.state <> 'question' or v_room.q_index <> p_q then raise exception 'closed' using errcode = 'P0001'; end if;
  if now() < v_room.q_started_at then raise exception 'not yet' using errcode = 'P0001'; end if;
  v_ms := greatest(0, floor(extract(epoch from (now() - v_room.q_started_at)) * 1000)::int);
  if v_ms > v_room.q_seconds * 1000 + 1500 then raise exception 'closed' using errcode = 'P0001'; end if;
  if p_choice < 0 or p_choice >= jsonb_array_length(v_room.questions -> p_q -> 'o') then raise exception 'bad choice' using errcode = '22023'; end if;
  v_right := p_choice = (v_room.questions -> p_q ->> 'a')::int;
  if v_right then
    v_points := 500 + round(500 * greatest(0, 1 - v_ms::numeric / (v_room.q_seconds * 1000)))::int;
  end if;
  insert into live_answers (room_id, player_id, q_index, choice, correct, ms, points)
  values (v_room.id, p_player, p_q, p_choice, v_right, v_ms, v_points)
  on conflict do nothing;
  if found then
    update live_players set score = score + v_points where id = p_player;
  end if;
  return jsonb_build_object('ok', true);
end $$;
