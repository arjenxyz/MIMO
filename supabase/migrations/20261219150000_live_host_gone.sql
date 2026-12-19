-- When the game screen (the board) goes away, the game ends for everyone.
-- The board shows it is there by asking for the room every second or two (host_seen).
-- When its tab closes it says 'away', and the game ends a few seconds later unless it
-- comes back (a reload does). With no sign of life for 90 seconds (a lost connection,
-- or a tab the browser put to sleep) the game ends too. The phones then read ended = 'host_left'.
alter table public.live_rooms add column if not exists host_seen timestamptz not null default now();
alter table public.live_rooms add column if not exists ended_reason text;

create or replace function public.live_gone(r public.live_rooms)
returns boolean language sql stable set search_path = public as $$
  select r.state <> 'done' and r.host_seen < now() - interval '90 seconds';
$$;

-- Ends a room whose board is gone; true if it did (or the room had already ended that way).
create or replace function public.live_expire(r public.live_rooms)
returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if public.live_gone(r) then
    update live_rooms set state = 'done', ended_reason = 'host_left', updated_at = now() where id = r.id and state <> 'done';
    return true;
  end if;
  return false;
end $$;

revoke execute on function public.live_gone(public.live_rooms), public.live_expire(public.live_rooms) from public, anon, authenticated;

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
  if public.live_gone(v_room) then
    v_room.state := 'done';
    v_room.ended_reason := 'host_left';
  end if;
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
    'ended', v_room.ended_reason,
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
    update live_rooms set state = 'done', ended_reason = coalesce(ended_reason, 'host_ended'), updated_at = now() where id = p_room;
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

create or replace function public.live_host_view(p_room uuid, p_key uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_room live_rooms;
begin
  select * into v_room from live_rooms where id = p_room and host_key = p_key;
  if not found then
    raise exception 'not the host' using errcode = '42501';
  end if;
  -- The board asks every second or two: that is its sign of life (written at most every 5 seconds).
  if not public.live_expire(v_room) and v_room.host_seen < now() - interval '5 seconds' then
    update live_rooms set host_seen = now() where id = p_room;
  end if;
  return public.live_view(p_room) || jsonb_build_object(
    'banned', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nick', nick) order by joined_at), '[]'::jsonb)
               from live_players where room_id = p_room and banned));
end $$;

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
  if found and public.live_expire(v_room) then
    raise exception 'ended' using errcode = 'P0001';
  end if;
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
