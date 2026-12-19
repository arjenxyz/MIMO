-- A lasting test room with the code 123456 and bots that play along.
-- The code is never given to a real game. The room is not deleted after 8 hours and
-- does not end when its game screen closes. Only a developer can open (reset) it,
-- which gives a new host key, clears the players and seats 12 bots again.
-- Bots answer on the server: each time the game screen refreshes (every second or two),
-- every bot whose planned moment has come answers, 1 to 8 seconds in, right or wrong by its skill.
alter table public.live_rooms add column if not exists is_test boolean not null default false;
alter table public.live_players add column if not exists bot_skill numeric;

create or replace function public.live_gone(r public.live_rooms)
returns boolean language sql stable set search_path = public as $$
  select r.state <> 'done' and not r.is_test and r.host_seen < now() - interval '90 seconds';
$$;

create or replace function public.live_bot_tick(p_room uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  v_room live_rooms;
  v_q jsonb;
  v_n int;
  v_a int;
  b record;
  v_ms int;
  v_right boolean;
  v_choice int;
  v_points int;
begin
  select * into v_room from live_rooms where id = p_room;
  if not found or not v_room.is_test or v_room.state <> 'question' or v_room.q_started_at is null then return; end if;
  v_q := v_room.questions -> v_room.q_index;
  v_n := jsonb_array_length(v_q -> 'o');
  v_a := (v_q ->> 'a')::int;
  for b in
    select p.id, p.bot_skill from live_players p
    where p.room_id = p_room and p.bot_skill is not null and not p.kicked
      and not exists (select 1 from live_answers x where x.player_id = p.id and x.q_index = v_room.q_index)
  loop
    -- Each bot has its own moment for each question, the same every time it is asked.
    v_ms := 1000 + abs(hashtext(b.id::text || ':' || v_room.q_index)) % least(7000, greatest(1000, v_room.q_seconds * 1000 - 1500));
    continue when now() < v_room.q_started_at + make_interval(secs => v_ms / 1000.0);
    v_right := abs(hashtext(b.id::text || ':right:' || v_room.q_index)) % 100 < b.bot_skill * 100;
    v_choice := case when v_right then v_a else (v_a + 1 + abs(hashtext(b.id::text || ':pick:' || v_room.q_index)) % (v_n - 1)) % v_n end;
    v_points := case when v_right then 500 + round(500 * greatest(0, 1 - v_ms::numeric / (v_room.q_seconds * 1000)))::int else 0 end;
    insert into live_answers (room_id, player_id, q_index, choice, correct, ms, points)
    values (p_room, b.id, v_room.q_index, v_choice, v_right, v_ms, v_points)
    on conflict do nothing;
    if found then
      update live_players set score = score + v_points where id = b.id;
    end if;
  end loop;
end $$;

-- Opens the test room for a developer: new questions, a new host key, 12 bots, nobody else.
create or replace function public.dev_test_room(p_questions jsonb, p_seconds int default 20)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_room live_rooms;
  v_bots text[] := array['Bot Ada', 'Bot Kaan', 'Bot Ece', 'Bot Mert', 'Bot Defne', 'Bot Can', 'Bot Elif', 'Bot Emre', 'Bot Lina', 'Bot Arda', 'Bot Nil', 'Bot Deniz'];
  v_skill numeric[] := array[0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35];
  i int;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not public.live_valid_questions(p_questions) then
    raise exception 'bad questions' using errcode = '22023';
  end if;
  select * into v_room from live_rooms where is_test order by created_at desc limit 1 for update;
  if found then
    delete from live_players where room_id = v_room.id;
    update live_rooms set questions = p_questions, q_seconds = least(60, greatest(5, coalesce(p_seconds, 20))), state = 'lobby', q_index = -1,
      q_started_at = null, locked = false, host_key = gen_random_uuid(), host_seen = now(), ended_reason = null, title = 'Test room', code = '123456', updated_at = now()
    where id = v_room.id returning * into v_room;
  else
    insert into live_rooms (code, title, questions, q_seconds, is_test)
    values ('123456', 'Test room', p_questions, least(60, greatest(5, coalesce(p_seconds, 20))), true)
    returning * into v_room;
  end if;
  for i in 1 .. array_length(v_bots, 1) loop
    insert into live_players (room_id, nick, nick_key, device, bot_skill)
    values (v_room.id, v_bots[i], public.live_nick_key(v_bots[i]), 'bot', v_skill[i]);
  end loop;
  return jsonb_build_object('room', v_room.id, 'code', v_room.code, 'key', v_room.host_key);
end $$;

revoke execute on function public.live_bot_tick(uuid) from public, anon, authenticated;
revoke execute on function public.dev_test_room(jsonb, int) from public, anon;
grant execute on function public.dev_test_room(jsonb, int) to authenticated;

create or replace function public.live_create(p_title text, p_questions jsonb, p_seconds int default 20)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_code text;
  v_room live_rooms;
  v_tries int := 0;
begin
  -- Old rooms go after a few hours, with their players and answers.
  delete from live_rooms where created_at < now() - interval '8 hours' and not is_test;
  if (select count(*) from live_rooms where created_at > now() - interval '10 minutes') >= 300 then
    raise exception 'too many rooms' using errcode = '54000';
  end if;
  if not public.live_valid_questions(p_questions) then
    raise exception 'bad questions' using errcode = '22023';
  end if;
  loop
    v_code := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
    exit when v_code <> '123456' and not exists (select 1 from live_rooms where code = v_code and (state <> 'done' or is_test));
    v_tries := v_tries + 1;
    if v_tries > 20 then raise exception 'no free code' using errcode = '54000'; end if;
  end loop;
  insert into live_rooms (code, title, questions, q_seconds)
  values (v_code, left(coalesce(p_title, ''), 80), p_questions, least(60, greatest(5, coalesce(p_seconds, 20))))
  returning * into v_room;
  return jsonb_build_object('room', v_room.id, 'code', v_room.code, 'key', v_room.host_key);
end $$;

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
    'test', v_room.is_test,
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
  perform public.live_bot_tick(p_room);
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
  perform public.live_bot_tick(p_room);
  return public.live_view(p_room) || jsonb_build_object(
    'banned', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nick', nick) order by joined_at), '[]'::jsonb)
               from live_players where room_id = p_room and banned));
end $$;
