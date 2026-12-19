-- The live class game: a Kahoot-style quiz. The board (the teacher's screen) opens a
-- room from a MIMO pack, students join from their phones with a nickname only, no
-- account. Rooms close at the end and are deleted after a few hours.
--
-- Three new tables. Nothing here reads, changes or deletes any existing table or data.
-- Nobody reads the tables directly: everything goes through the functions below, which
-- check the host key or the player token.

create table if not exists public.live_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  host_key uuid not null default gen_random_uuid(),
  title text not null default '' check (char_length(title) <= 80),
  questions jsonb not null,
  q_seconds int not null default 20 check (q_seconds between 5 and 60),
  state text not null default 'lobby' check (state in ('lobby', 'question', 'reveal', 'board', 'done')),
  q_index int not null default -1,
  q_started_at timestamptz,
  locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists live_rooms_code_idx on public.live_rooms (code) where state <> 'done';
create index if not exists live_rooms_created_idx on public.live_rooms (created_at);

create table if not exists public.live_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms (id) on delete cascade,
  nick text not null check (char_length(nick) between 2 and 16),
  nick_key text not null,
  token uuid not null default gen_random_uuid(),
  score int not null default 0,
  kicked boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (room_id, nick_key)
);

create table if not exists public.live_answers (
  room_id uuid not null references public.live_rooms (id) on delete cascade,
  player_id uuid not null references public.live_players (id) on delete cascade,
  q_index int not null,
  choice int not null,
  correct boolean not null,
  ms int not null,
  points int not null,
  at timestamptz not null default now(),
  primary key (player_id, q_index)
);
create index if not exists live_answers_room_idx on public.live_answers (room_id, q_index);

alter table public.live_rooms enable row level security;
alter table public.live_players enable row level security;
alter table public.live_answers enable row level security;
-- No policies: the tables are reached only through the functions below.

-- Nicknames: the same check as lib/live/nick.ts. Returns null when the name is fine,
-- else 'length', 'chars' or 'bad'.
create or replace function public.live_nick_fold(p text)
returns text language sql immutable as $$
  select translate(lower(translate(p, 'İIıŞşÇçĞğÖöÜüÂâÎîÛû', 'iiissccggoouuaaiiuu')), '0134578@$!|+9', 'oieastbasiitg')
$$;

create or replace function public.live_nick_key(p text)
returns text language sql immutable as $$
  select regexp_replace(regexp_replace(public.live_nick_fold(btrim(p)), '[^a-z]', '', 'g'), '(.)\1+', '\1', 'g')
$$;

create or replace function public.live_nick_problem(p text)
returns text language plpgsql immutable as $$
declare
  v_nick text := regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g');
  v_whole text;
  v_tok text;
  v_long text[] := array['orospu', 'siktir', 'sikik', 'sikis', 'sikim', 'sikiyim', 'sikerim', 'sikeyim', 'yarak', 'amcik', 'aminak', 'anani', 'ananin', 'gavat', 'kahpe', 'pezevenk', 'yavsak', 'serefsiz', 'surtuk', 'fahise', 'kaltak', 'pust', 'tasak', 'godos', 'ibne', 'gerizekali', 'salak', 'aptal', 'gotveren', 'gotlek', 'fuck', 'shit', 'bitch', 'cunt', 'pusy', 'ashole', 'bastard', 'whore', 'slut', 'niger', 'niga', 'fagot', 'retard', 'porn', 'penis', 'vagina', 'dildo', 'nazi', 'hitler'];
  v_short text[] := array['am', 'amk', 'aq', 'oc', 'pic', 'sik', 'got', 'mal', 'dick', 'cock', 'tits', 'cum', 'fag', 'rape', 'sex', 'sexy', 'ass'];
begin
  if char_length(v_nick) < 2 or char_length(v_nick) > 16 then return 'length'; end if;
  if v_nick !~ '^[[:alpha:][:digit:] ._-]+$' or v_nick !~ '[[:alpha:]]' then return 'chars'; end if;
  v_whole := public.live_nick_key(v_nick);
  if exists (select 1 from unnest(v_long) w where position(w in v_whole) > 0) then return 'bad'; end if;
  if v_whole = any (v_short) then return 'bad'; end if;
  for v_tok in select regexp_replace(t, '(.)\1+', '\1', 'g') from regexp_split_to_table(public.live_nick_fold(v_nick), '[^a-z]+') t loop
    if v_tok <> '' and v_tok = any (v_short) then return 'bad'; end if;
  end loop;
  return null;
end $$;

-- Check the questions a board sends: 1 to 30, each a prompt and 2 to 4 options.
create or replace function public.live_valid_questions(q jsonb)
returns boolean language plpgsql immutable as $$
declare
  v jsonb;
begin
  if jsonb_typeof(q) <> 'array' or jsonb_array_length(q) not between 1 and 30 or pg_column_size(q) > 60000 then return false; end if;
  for v in select * from jsonb_array_elements(q) loop
    if jsonb_typeof(v->'p') <> 'string' or char_length(v->>'p') not between 1 and 80 then return false; end if;
    if jsonb_typeof(v->'o') <> 'array' or jsonb_array_length(v->'o') not between 2 and 4 then return false; end if;
    if exists (select 1 from jsonb_array_elements(v->'o') o where jsonb_typeof(o) <> 'string' or char_length(o #>> '{}') not between 1 and 80) then return false; end if;
    if jsonb_typeof(v->'a') <> 'number' or (v->>'a')::int not between 0 and jsonb_array_length(v->'o') - 1 then return false; end if;
  end loop;
  return true;
end $$;

-- Open a room. Returns its id, the 6-digit code and the host key (kept on the board only).
create or replace function public.live_create(p_title text, p_questions jsonb, p_seconds int default 20)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_code text;
  v_room live_rooms;
  v_tries int := 0;
begin
  -- Old rooms go after a few hours, with their players and answers.
  delete from live_rooms where created_at < now() - interval '8 hours';
  if (select count(*) from live_rooms where created_at > now() - interval '10 minutes') >= 300 then
    raise exception 'too many rooms' using errcode = '54000';
  end if;
  if not public.live_valid_questions(p_questions) then
    raise exception 'bad questions' using errcode = '22023';
  end if;
  loop
    v_code := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
    exit when not exists (select 1 from live_rooms where code = v_code and state <> 'done');
    v_tries := v_tries + 1;
    if v_tries > 20 then raise exception 'no free code' using errcode = '54000'; end if;
  end loop;
  insert into live_rooms (code, title, questions, q_seconds)
  values (v_code, left(coalesce(p_title, ''), 80), p_questions, least(60, greatest(5, coalesce(p_seconds, 20))))
  returning * into v_room;
  return jsonb_build_object('room', v_room.id, 'code', v_room.code, 'key', v_room.host_key);
end $$;

-- What the board does: start, next, reveal, board, end, kick a player, lock or unlock the room.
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
    update live_players set kicked = true where id = p_player and room_id = p_room;
  elsif p_action in ('lock', 'unlock') then
    update live_rooms set locked = (p_action = 'lock'), updated_at = now() where id = p_room;
  end if;
  return public.live_view(p_room);
end $$;

-- Join with the code and a nickname.
create or replace function public.live_join(p_code text, p_nick text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_room live_rooms;
  v_nick text := regexp_replace(btrim(coalesce(p_nick, '')), '\s+', ' ', 'g');
  v_problem text;
  v_player live_players;
begin
  select * into v_room from live_rooms
  where code = btrim(coalesce(p_code, '')) and state <> 'done' and created_at > now() - interval '8 hours'
  order by created_at desc limit 1;
  if not found then raise exception 'no_room' using errcode = 'P0002'; end if;
  if v_room.locked then raise exception 'locked' using errcode = 'P0001'; end if;
  v_problem := public.live_nick_problem(v_nick);
  if v_problem is not null then raise exception 'nick_%', v_problem using errcode = '22023'; end if;
  if (select count(*) from live_players where room_id = v_room.id and not kicked) >= 100 then
    raise exception 'full' using errcode = 'P0001';
  end if;
  if exists (select 1 from live_players where room_id = v_room.id and nick_key = public.live_nick_key(v_nick)) then
    raise exception 'nick_taken' using errcode = '23505';
  end if;
  insert into live_players (room_id, nick, nick_key) values (v_room.id, v_nick, public.live_nick_key(v_nick)) returning * into v_player;
  return jsonb_build_object('room', v_room.id, 'player', v_player.id, 'token', v_player.token, 'nick', v_player.nick);
end $$;

-- A player's answer to the open question. Quicker right answers get more points (500 to 1000).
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

-- While a question is open, scores leave out its points, so nobody can tell the right answer early.
create or replace function public.live_shown_score(r public.live_rooms, p public.live_players)
returns int language sql stable security definer set search_path = public as $$
  select p.score - case when r.state = 'question'
    then coalesce((select a.points from live_answers a where a.player_id = p.id and a.q_index = r.q_index), 0) else 0 end
$$;

-- Everything a screen needs. The right answer shows only once it is revealed;
-- with a player id and token it also says how that player is doing.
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
        'answer', (select jsonb_build_object('choice', choice, 'correct', case when v_open then correct end, 'points', case when v_open then points end)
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
    'me', v_me
  );
end $$;

revoke all on public.live_rooms, public.live_players, public.live_answers from anon, authenticated;
grant execute on function public.live_create(text, jsonb, int), public.live_host(uuid, uuid, text, uuid), public.live_join(text, text),
  public.live_answer(uuid, uuid, int, int), public.live_view(uuid, uuid, uuid), public.live_nick_problem(text) to anon, authenticated;
revoke execute on function public.live_shown_score(public.live_rooms, public.live_players) from public, anon, authenticated;
