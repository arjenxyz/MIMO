-- The test room seats 40 bots, so a full class can be tried on the board.
create or replace function public.dev_test_room(p_questions jsonb, p_seconds int default 20)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_room live_rooms;
  v_bots text[] := array[
    'Bot Ada', 'Bot Kaan', 'Bot Ece', 'Bot Mert', 'Bot Defne', 'Bot Can', 'Bot Elif', 'Bot Emre', 'Bot Lina', 'Bot Arda',
    'Bot Nil', 'Bot Deniz', 'Bot Zeynep', 'Bot Ali', 'Bot Selin', 'Bot Burak', 'Bot Ela', 'Bot Ozan', 'Bot Ayla', 'Bot Kerem',
    'Bot Duru', 'Bot Efe', 'Bot Ipek', 'Bot Baran', 'Bot Asli', 'Bot Umut', 'Bot Melis', 'Bot Tuna', 'Bot Sude', 'Bot Onur',
    'Bot Naz', 'Bot Yigit', 'Bot Ceren', 'Bot Alp', 'Bot Derin', 'Bot Eren', 'Bot Irmak', 'Bot Kuzey', 'Bot Mina', 'Bot Poyraz'];
  i int;
  n int;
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
  n := array_length(v_bots, 1);
  -- From very good (0.92) down to unsure (0.3), so the scores spread out.
  for i in 1 .. n loop
    insert into live_players (room_id, nick, nick_key, device, bot_skill)
    values (v_room.id, v_bots[i], public.live_nick_key(v_bots[i]), 'bot', round(0.92 - (i - 1) * 0.62 / (n - 1), 2));
  end loop;
  return jsonb_build_object('room', v_room.id, 'code', v_room.code, 'key', v_room.host_key);
end $$;

revoke execute on function public.dev_test_room(jsonb, int) from public, anon;
grant execute on function public.dev_test_room(jsonb, int) to authenticated;
