-- Pixel wall: one shared 64 x 64 picture that everybody draws together, one pixel at a time.
-- Pixels are earned with word questions. Only new tables and functions; nothing old is changed
-- except admin_set_module, which now also knows the 'place' section.

create table if not exists public.place_pixels (
  x smallint not null check (x between 0 and 63),
  y smallint not null check (y between 0 and 63),
  color smallint not null check (color between 0 and 15),
  user_id uuid references auth.users (id) on delete set null,
  placed_at timestamptz not null default now(),
  primary key (x, y)
);

create table if not exists public.place_log (
  id bigint generated always as identity primary key,
  x smallint not null,
  y smallint not null,
  color smallint,            -- null: the pixel was cleared
  user_id uuid references auth.users (id) on delete set null,
  by_mod boolean not null default false,
  placed_at timestamptz not null default now()
);
create index if not exists place_log_xy on public.place_log (x, y, id desc);
create index if not exists place_log_user on public.place_log (user_id, placed_at desc);

create table if not exists public.place_players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pixels smallint not null default 3 check (pixels between 0 and 20),
  last_placed timestamptz,
  placed_total integer not null default 0,
  right_total integer not null default 0,
  q_sense text,
  q_answer smallint,
  q_at timestamptz,
  wait_until timestamptz
);

create table if not exists public.place_bans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text,
  banned_by text,
  banned_at timestamptz not null default now()
);

alter table public.place_pixels enable row level security;
alter table public.place_log enable row level security;
alter table public.place_players enable row level security;
alter table public.place_bans enable row level security;

drop policy if exists "the wall is public" on public.place_pixels;
create policy "the wall is public" on public.place_pixels for select to anon, authenticated using (true);
drop policy if exists "own wall player row" on public.place_players;
create policy "own wall player row" on public.place_players for select to authenticated using (user_id = auth.uid());
grant select on public.place_pixels to anon, authenticated;
grant select on public.place_players to authenticated;

-- Live updates for everyone who has the wall open.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'place_pixels') then
    alter publication supabase_realtime add table public.place_pixels;
  end if;
end $$;

-- The whole wall as 4096 characters, row by row: 0-9a-f is a colour, '.' is empty.
create or replace function public.place_board()
returns text language sql stable security definer set search_path = public as $$
  select string_agg(coalesce(substr('0123456789abcdef', p.color + 1, 1), '.'), '' order by gy.y, gx.x)
  from generate_series(0, 63) gy(y)
  cross join generate_series(0, 63) gx(x)
  left join public.place_pixels p on p.x = gx.x and p.y = gy.y;
$$;

create or replace function public.place_is_open()
returns boolean language sql stable security definer set search_path = public as $$
  select not coalesce((select (value -> 'place' ->> 'locked')::boolean from app_flags where key = 'module_locks'), false);
$$;

create or replace function public.place_blocked()
returns boolean language sql stable security definer set search_path = public as $$
  select not public.is_developer() and (
    public.my_ban_status() or exists (select 1 from public.place_bans b where b.user_id = auth.uid()));
$$;

-- Me on the wall: pixels in hand, when I can place again, and whether I can draw at all.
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
    'next_at', r.last_placed + interval '3 seconds',
    'placed', r.placed_total,
    'right', r.right_total);
end $$;

-- A word question: an English word and four Turkish meanings.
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
  if r.pixels >= 20 then return jsonb_build_object('full', true, 'pixels', r.pixels); end if;
  if r.wait_until is not null and r.wait_until > now() then
    raise exception 'wait' using errcode = '54000', detail = to_char(r.wait_until, 'YYYY-MM-DD"T"HH24:MI:SS.MSOF');
  end if;

  -- An open question comes back the same, so asking again gives no new chance.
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

  -- Three wrong meanings from other words, the same part of speech when possible.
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

  return jsonb_build_object('id', v_sense, 'word', v_lemma, 'pos', v_pos, 'options', to_jsonb(v_opts), 'pixels', r.pixels);
end $$;

-- The answer: right gives two pixels (up to 20), wrong means a short wait.
create or replace function public.place_answer(p_choice smallint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.place_players; v_right boolean; v_answer smallint;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into r from public.place_players where user_id = auth.uid() for update;
  if r.user_id is null or r.q_sense is null or r.q_at < now() - interval '2 minutes' then
    raise exception 'no question' using errcode = 'P0001';
  end if;
  v_answer := r.q_answer;
  v_right := p_choice = v_answer;
  update public.place_players set
    q_sense = null, q_answer = null, q_at = null,
    pixels = case when v_right then least(pixels + 2, 20) else pixels end,
    right_total = right_total + case when v_right then 1 else 0 end,
    wait_until = case when v_right then null else now() + interval '5 seconds' end
  where user_id = auth.uid()
  returning * into r;
  return jsonb_build_object('right', v_right, 'answer', v_answer, 'pixels', r.pixels, 'wait_until', r.wait_until);
end $$;

-- Place one pixel. It costs one pixel from your hand; one every 3 seconds at most.
create or replace function public.place_pixel(p_x smallint, p_y smallint, p_color smallint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.place_players;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not public.place_is_open() and not public.is_developer() then raise exception 'closed' using errcode = '42501'; end if;
  if public.place_blocked() then raise exception 'blocked' using errcode = '42501'; end if;
  if p_x not between 0 and 63 or p_y not between 0 and 63 or p_color not between 0 and 15 then
    raise exception 'outside the wall' using errcode = '22023';
  end if;
  insert into public.place_players (user_id) values (auth.uid()) on conflict do nothing;
  select * into r from public.place_players where user_id = auth.uid() for update;
  if r.pixels < 1 then raise exception 'no pixels' using errcode = 'P0001'; end if;
  if r.last_placed is not null and r.last_placed > now() - interval '3 seconds' then
    raise exception 'too fast' using errcode = '54000';
  end if;
  insert into public.place_pixels (x, y, color, user_id, placed_at) values (p_x, p_y, p_color, auth.uid(), now())
    on conflict (x, y) do update set color = excluded.color, user_id = excluded.user_id, placed_at = excluded.placed_at;
  insert into public.place_log (x, y, color, user_id) values (p_x, p_y, p_color, auth.uid());
  update public.place_players set pixels = pixels - 1, last_placed = now(), placed_total = placed_total + 1
  where user_id = auth.uid() returning * into r;
  return jsonb_build_object('pixels', r.pixels, 'next_at', r.last_placed + interval '3 seconds');
end $$;

-- ---------- Moderators ----------

create or replace function public.place_guard()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.chat_can_moderate() then raise exception 'not allowed' using errcode = '42501'; end if;
end $$;

-- Who placed this pixel, and how many pixels they placed in the last day.
create or replace function public.place_who(p_x smallint, p_y smallint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.place_pixels;
begin
  perform public.place_guard();
  select * into p from public.place_pixels where x = p_x and y = p_y;
  if p.x is null then return null; end if;
  return jsonb_build_object(
    'user_id', p.user_id,
    'name', (select coalesce(nullif(btrim(l.display_name), ''), split_part(u.email, '@', 1))
             from auth.users u left join public.learners l on l.id = u.id where u.id = p.user_id),
    'placed_at', p.placed_at,
    'color', p.color,
    'day', (select count(*) from public.place_log g where g.user_id = p.user_id and g.placed_at > now() - interval '1 day' and not g.by_mod),
    'blocked', exists (select 1 from public.place_bans b where b.user_id = p.user_id));
end $$;

-- Clear a box of the wall (both corners included).
create or replace function public.place_wipe(p_x0 smallint, p_y0 smallint, p_x1 smallint, p_y1 smallint)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform public.place_guard();
  with gone as (
    delete from public.place_pixels
    where x between least(p_x0, p_x1) and greatest(p_x0, p_x1) and y between least(p_y0, p_y1) and greatest(p_y0, p_y1)
    returning x, y)
  insert into public.place_log (x, y, color, user_id, by_mod) select x, y, null, auth.uid(), true from gone;
  get diagnostics n = row_count;
  perform public.log_admin('place_wipe', null, format('%s,%s to %s,%s', p_x0, p_y0, p_x1, p_y1));
  return n;
end $$;

-- Stop someone drawing. With p_undo_hours, their pixels from that time go back to what was there before.
create or replace function public.place_ban(p_user uuid, p_reason text default null, p_undo_hours integer default 24)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0; c record; prev record;
begin
  perform public.place_guard();
  if p_user is null or p_user = auth.uid() then raise exception 'not this person' using errcode = '22023'; end if;
  if exists (select 1 from auth.users u join public.developers d on d.email = lower(u.email) where u.id = p_user) then
    raise exception 'not this person' using errcode = '22023';
  end if;
  insert into public.place_bans (user_id, reason, banned_by)
    values (p_user, nullif(left(btrim(coalesce(p_reason, '')), 200), ''), lower(coalesce(auth.jwt() ->> 'email', '')))
    on conflict (user_id) do update set reason = excluded.reason, banned_by = excluded.banned_by, banned_at = now();
  if coalesce(p_undo_hours, 0) > 0 then
    for c in select x, y from public.place_pixels
             where user_id = p_user and placed_at > now() - make_interval(hours => least(p_undo_hours, 720)) loop
      select g.color, g.user_id into prev from public.place_log g
      where g.x = c.x and g.y = c.y and g.user_id is distinct from p_user
        and not exists (select 1 from public.place_bans b where b.user_id = g.user_id)
      order by g.id desc limit 1;
      if prev.color is null then
        delete from public.place_pixels where x = c.x and y = c.y;
      else
        update public.place_pixels set color = prev.color, user_id = prev.user_id, placed_at = now() where x = c.x and y = c.y;
      end if;
      insert into public.place_log (x, y, color, user_id, by_mod) values (c.x, c.y, prev.color, auth.uid(), true);
      n := n + 1;
    end loop;
  end if;
  perform public.log_admin('place_ban', p_user, null);
  return n;
end $$;

create or replace function public.place_unban(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.place_guard();
  delete from public.place_bans where user_id = p_user;
  perform public.log_admin('place_unban', p_user, null);
end $$;

create or replace function public.place_bans_list()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.place_guard();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'user_id', b.user_id,
      'name', coalesce(nullif(btrim(l.display_name), ''), split_part(u.email, '@', 1)),
      'reason', b.reason, 'banned_at', b.banned_at) order by b.banned_at desc)
    from public.place_bans b left join auth.users u on u.id = b.user_id left join public.learners l on l.id = b.user_id), '[]'::jsonb);
end $$;

revoke all on function public.place_board() from public;
revoke all on function public.place_is_open() from public;
revoke all on function public.place_blocked() from public;
revoke all on function public.place_me() from public;
revoke all on function public.place_question() from public;
revoke all on function public.place_answer(smallint) from public;
revoke all on function public.place_pixel(smallint, smallint, smallint) from public;
revoke all on function public.place_guard() from public;
revoke all on function public.place_who(smallint, smallint) from public;
revoke all on function public.place_wipe(smallint, smallint, smallint, smallint) from public;
revoke all on function public.place_ban(uuid, text, integer) from public;
revoke all on function public.place_unban(uuid) from public;
revoke all on function public.place_bans_list() from public;
grant execute on function public.place_board() to anon, authenticated;
grant execute on function public.place_me() to anon, authenticated;
grant execute on function public.place_question() to authenticated;
grant execute on function public.place_answer(smallint) to authenticated;
grant execute on function public.place_pixel(smallint, smallint, smallint) to authenticated;
grant execute on function public.place_who(smallint, smallint) to authenticated;
grant execute on function public.place_wipe(smallint, smallint, smallint, smallint) to authenticated;
grant execute on function public.place_ban(uuid, text, integer) to authenticated;
grant execute on function public.place_unban(uuid) to authenticated;
grant execute on function public.place_bans_list() to authenticated;

-- The developer panel can now also lock the pixel wall.
create or replace function public.admin_set_module(p_key text, p_locked boolean, p_reason text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
begin
  perform public.admin_guard();
  if p_key not in ('today', 'packs', 'practice', 'progress', 'search', 'taboo', 'place') then
    raise exception 'unknown module' using errcode = '22023';
  end if;
  select coalesce(value, '{}'::jsonb) into v from app_flags where key = 'module_locks';
  if p_locked then
    v := coalesce(v, '{}'::jsonb) || jsonb_build_object(p_key, jsonb_build_object(
      'locked', true,
      'reason', coalesce(p_reason, 'updating'),
      'note', nullif(left(btrim(coalesce(p_note, '')), 280), ''),
      'since', now()));
  else
    v := coalesce(v, '{}'::jsonb) - p_key;
  end if;
  insert into app_flags (key, value, updated_at) values ('module_locks', v, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return v;
end $$;
