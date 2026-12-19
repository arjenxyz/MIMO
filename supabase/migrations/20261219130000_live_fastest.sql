-- The fastest right answers: the top three of each question once it is shown,
-- the quickest players over the whole game at the end, and each player's own time.
-- Same as live_view in 20261219090000_live_game.sql with 'fastest', 'speedy' and me.ms added.
create or replace function public.live_view(p_room uuid, p_player uuid default null, p_token uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_room live_rooms;
  v_q jsonb;
  v_open boolean;
  v_me jsonb := null;
  v_player live_players;
begin
  select * into v_room from live_rooms where id = p_room;
  if not found then return null; end if;
  v_open := v_room.state in ('reveal', 'board', 'done');
  if v_room.q_index >= 0 then
    v_q := v_room.questions -> v_room.q_index;
  end if;
  if p_player is not null then
    select * into v_player from live_players where id = p_player and token = p_token and room_id = p_room;
    if found then
      v_me := jsonb_build_object(
        'nick', v_player.nick,
        'score', public.live_shown_score(v_room, v_player),
        'kicked', v_player.kicked,
        'rank', (select count(*) + 1 from live_players p where p.room_id = p_room and not p.kicked
                 and public.live_shown_score(v_room, p) > public.live_shown_score(v_room, v_player)),
        'answer', (select jsonb_build_object('choice', choice, 'correct', case when v_open then correct end, 'points', case when v_open then points end, 'ms', case when v_open then ms end)
                   from live_answers where player_id = p_player and q_index = v_room.q_index)
      );
    end if;
  end if;
  return jsonb_build_object(
    'state', v_room.state,
    'code', v_room.code,
    'title', v_room.title,
    'locked', v_room.locked,
    'index', v_room.q_index,
    'total', jsonb_array_length(v_room.questions),
    'seconds', v_room.q_seconds,
    'startedAt', case when v_room.q_started_at is null then null else floor(extract(epoch from v_room.q_started_at) * 1000) end,
    'now', floor(extract(epoch from now()) * 1000),
    'question', case when v_q is null then null else jsonb_build_object('p', v_q -> 'p', 'o', v_q -> 'o', 'a', case when v_open then v_q -> 'a' end) end,
    'answered', (select count(*) from live_answers where room_id = p_room and q_index = v_room.q_index),
    'counts', case when v_open and v_q is not null then (
      select coalesce(jsonb_agg(n order by i), '[]'::jsonb) from (
        select i, (select count(*) from live_answers where room_id = p_room and q_index = v_room.q_index and choice = i) n
        from generate_series(0, jsonb_array_length(v_q -> 'o') - 1) i) c) end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nick', nick, 'score', shown) order by shown desc, joined_at), '[]'::jsonb)
                from (select p.id, p.nick, p.joined_at, public.live_shown_score(v_room, p) shown
                      from live_players p where p.room_id = p_room and not p.kicked) x),
    'fastest', case when v_open and v_q is not null then (
      select coalesce(jsonb_agg(jsonb_build_object('nick', f.nick, 'ms', f.ms) order by f.ms), '[]'::jsonb) from (
        select p.nick, a.ms from live_answers a join live_players p on p.id = a.player_id
        where a.room_id = p_room and a.q_index = v_room.q_index and a.correct and not p.kicked
        order by a.ms limit 3) f) end,
    'speedy', case when v_room.state = 'done' then (
      select coalesce(jsonb_agg(jsonb_build_object('nick', s.nick, 'ms', s.ms, 'right', s.n) order by s.ms), '[]'::jsonb) from (
        select p.nick, round(avg(a.ms))::int ms, count(*) n from live_answers a join live_players p on p.id = a.player_id
        where a.room_id = p_room and a.correct and not p.kicked
        group by p.id, p.nick
        having count(*) >= greatest(1, ceil((v_room.q_index + 1) / 2.0))
        order by avg(a.ms) limit 3) s) end,
    'me', v_me
  );
end $$;
