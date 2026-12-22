-- Pixel wall, bigger and finer: 256 x 256 squares and 64 colours.
-- More pixels per right answer, a bonus for answers in a row, one pixel per second.
-- New pixels reach other screens by asking for changes every few seconds
-- (cheaper on the free plan than one live message per pixel per viewer).
-- No user data is removed. The few pixels already on the wall get the nearest new colour.

alter table public.place_pixels drop constraint if exists place_pixels_x_check;
alter table public.place_pixels drop constraint if exists place_pixels_y_check;
alter table public.place_pixels drop constraint if exists place_pixels_color_check;

-- Old 16 colours to the nearest of the new 64.
update public.place_pixels set color = (array[0,1,3,6,17,21,29,12,26,34,37,42,51,52,61,10])[color + 1] where color between 0 and 15;
update public.place_log set color = (array[0,1,3,6,17,21,29,12,26,34,37,42,51,52,61,10])[color + 1] where color between 0 and 15;

alter table public.place_pixels add constraint place_pixels_x_check check (x between 0 and 255);
alter table public.place_pixels add constraint place_pixels_y_check check (y between 0 and 255);
alter table public.place_pixels add constraint place_pixels_color_check check (color between 0 and 63);

alter table public.place_players drop constraint if exists place_players_pixels_check;
alter table public.place_players add constraint place_players_pixels_check check (pixels between 0 and 300);
alter table public.place_players alter column pixels set default 10;
alter table public.place_players add column if not exists streak smallint not null default 0;

-- Live messages are no longer used for the wall.
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'place_pixels') then
    alter publication supabase_realtime drop table public.place_pixels;
  end if;
end $$;

-- 64 symbols for 64 colours; '.' is an empty square.
create or replace function public.place_code(c smallint)
returns text language sql immutable as $$
  select coalesce(substr('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_', c + 1, 1), '.');
$$;

-- The whole wall, row by row, and the newest change it includes.
create or replace function public.place_snapshot()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'size', 256,
    'last', coalesce((select max(id) from public.place_log where placed_at < now() - interval '1 second'), 0),
    'board', (select string_agg(public.place_code(p.color), '' order by gy.y, gx.x)
              from generate_series(0, 255) gy(y)
              cross join generate_series(0, 255) gx(x)
              left join public.place_pixels p on p.x = gx.x and p.y = gy.y));
$$;

-- What changed after a change number: "x.y.c" items split by ",", c empty for a cleared square.
-- Changes from the last second wait for the next call, so none is missed.
create or replace function public.place_since(p_after bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_last bigint; v_n integer; v_changes text;
begin
  select max(id), count(*), string_agg(x || '.' || y || '.' || coalesce(color::text, ''), ',' order by id)
    into v_last, v_n, v_changes
  from (select id, x, y, color from public.place_log
        where id > coalesce(p_after, 0) and placed_at < now() - interval '1 second'
        order by id limit 3000) g;
  if v_n >= 3000 then return jsonb_build_object('reset', true); end if;
  return jsonb_build_object('last', coalesce(v_last, p_after), 'changes', coalesce(v_changes, ''));
end $$;

create or replace function public.place_me()
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.place_players;
begin
  if auth.uid() is null then
    return jsonb_build_object('signed_in', false, 'open', public.place_is_open());
  end if;
  insert into public.place_players (user_id) values (auth.uid()) on conflict do nothing;
  select * into r from public.place_players where user_id = auth.uid();
  return jsonb_build_object(
    'signed_in', true,
    'open', public.place_is_open(),
    'blocked', public.place_blocked(),
    'mod', public.chat_can_moderate(),
    'pixels', r.pixels,
    'streak', r.streak,
    'next_at', r.last_placed + interval '1 second',
    'placed', r.placed_total,
    'right', r.right_total);
end $$;

create or replace function public.place_question()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.place_players;
  v_sense text; v_lemma text; v_pos text; v_tr text;
  v_opts text[]; v_answer smallint;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if public.place_blocked() then raise exception 'blocked' using errcode = '42501'; end if;
  insert into public.place_players (user_id) values (auth.uid()) on conflict do nothing;
  select * into r from public.place_players where user_id = auth.uid() for update;
  if r.pixels >= 300 then return jsonb_build_object('full', true, 'pixels', r.pixels); end if;
  if r.wait_until is not null and r.wait_until > now() then
    raise exception 'wait' using errcode = '54000';
  end if;

  if r.q_sense is not null and r.q_at > now() - interval '2 minutes' then
    v_sense := r.q_sense;
  else
    select s.id into v_sense
    from public.senses s join public.lexemes l on l.id = s.lexeme_id
    where l.status = 'live' and l.cefr in ('A1', 'A2', 'B1') and s.position = 1
      and coalesce(btrim(s.tr), '') <> '' and l.lemma !~ '\s'
    order by random() limit 1;
    if v_sense is null then raise exception 'no words' using errcode = 'P0001'; end if;
  end if;

  select s.tr, l.lemma, l.pos into v_tr, v_lemma, v_pos
  from public.senses s join public.lexemes l on l.id = s.lexeme_id where s.id = v_sense;

  select array_agg(t order by random()) into v_opts from (
    select v_tr as t
    union all
    (select o.tr from (
       select distinct on (lower(s.tr)) s.tr, (l.pos is not distinct from v_pos) as same_pos
       from public.senses s join public.lexemes l on l.id = s.lexeme_id
       where l.status = 'live' and s.position = 1 and l.lemma <> v_lemma
         and l.cefr in ('A1', 'A2', 'B1') and coalesce(btrim(s.tr), '') <> '' and lower(s.tr) <> lower(v_tr)
         and s.tr !~* ('(^|[ ,;])' || regexp_replace(v_tr, '[^[:alnum:]çğıöşüÇĞİÖŞÜ ]', '', 'g') || '($|[ ,;])')
         and random() < 0.08
       order by lower(s.tr)) o
     order by o.same_pos desc, random() limit 3)
  ) z;
  v_answer := array_position(v_opts, v_tr) - 1;

  update public.place_players set q_sense = v_sense, q_answer = v_answer,
    q_at = case when q_sense = v_sense then q_at else now() end
  where user_id = auth.uid();

  return jsonb_build_object('id', v_sense, 'word', v_lemma, 'pos', v_pos, 'options', to_jsonb(v_opts), 'pixels', r.pixels, 'streak', r.streak);
end $$;

-- Right: 10 pixels, and 10 more for every third right answer in a row (up to 300). Wrong: a 5 second wait.
create or replace function public.place_answer(p_choice smallint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.place_players; v_right boolean; v_answer smallint; v_gain integer := 0;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into r from public.place_players where user_id = auth.uid() for update;
  if r.user_id is null or r.q_sense is null or r.q_at < now() - interval '2 minutes' then
    raise exception 'no question' using errcode = 'P0001';
  end if;
  v_answer := r.q_answer;
  v_right := p_choice = v_answer;
  if v_right then
    v_gain := 10 + case when (r.streak + 1) % 3 = 0 then 10 else 0 end;
  end if;
  update public.place_players set
    q_sense = null, q_answer = null, q_at = null,
    pixels = least(pixels + v_gain, 300),
    streak = case when v_right then least(streak + 1, 999) else 0 end,
    right_total = right_total + case when v_right then 1 else 0 end,
    wait_until = case when v_right then null else now() + interval '5 seconds' end
  where user_id = auth.uid()
  returning * into r;
  return jsonb_build_object('right', v_right, 'answer', v_answer, 'pixels', r.pixels, 'gain', v_gain, 'streak', r.streak, 'wait_until', r.wait_until);
end $$;

-- Place one pixel: one from your hand, one per second at most.
create or replace function public.place_pixel(p_x smallint, p_y smallint, p_color smallint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.place_players;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not public.place_is_open() and not public.is_developer() then raise exception 'closed' using errcode = '42501'; end if;
  if public.place_blocked() then raise exception 'blocked' using errcode = '42501'; end if;
  if p_x not between 0 and 255 or p_y not between 0 and 255 or p_color not between 0 and 63 then
    raise exception 'outside the wall' using errcode = '22023';
  end if;
  insert into public.place_players (user_id) values (auth.uid()) on conflict do nothing;
  select * into r from public.place_players where user_id = auth.uid() for update;
  if r.pixels < 1 then raise exception 'no pixels' using errcode = 'P0001'; end if;
  if r.last_placed is not null and r.last_placed > now() - interval '900 milliseconds' then
    raise exception 'too fast' using errcode = '54000';
  end if;
  insert into public.place_pixels (x, y, color, user_id, placed_at) values (p_x, p_y, p_color, auth.uid(), now())
    on conflict (x, y) do update set color = excluded.color, user_id = excluded.user_id, placed_at = excluded.placed_at;
  insert into public.place_log (x, y, color, user_id) values (p_x, p_y, p_color, auth.uid());
  update public.place_players set pixels = pixels - 1, last_placed = now(), placed_total = placed_total + 1
  where user_id = auth.uid() returning * into r;
  -- Now and then, forget history older than two weeks, so the log stays small.
  if random() < 0.002 then
    delete from public.place_log where id in (select id from public.place_log where placed_at < now() - interval '14 days' order by id limit 5000);
  end if;
  return jsonb_build_object('pixels', r.pixels, 'next_at', r.last_placed + interval '1 second');
end $$;

revoke all on function public.place_code(smallint) from public;
revoke all on function public.place_snapshot() from public;
revoke all on function public.place_since(bigint) from public;
grant execute on function public.place_code(smallint) to anon, authenticated;
grant execute on function public.place_snapshot() to anon, authenticated;
grant execute on function public.place_since(bigint) to anon, authenticated;

-- The old 64 x 64 reader is no longer used.
drop function if exists public.place_board();
