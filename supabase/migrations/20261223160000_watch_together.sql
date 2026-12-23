-- Watch together: one room where everyone sees the same YouTube video at the same moment.
-- YouTube plays the video on each device; the database only keeps what plays and where it is.
-- Members suggest and vote, the developer and moderators decide. Only adds things.

-- The room's chat is a normal chat channel, so it can be archived in the community settings to close the room.
insert into public.chat_channels (id, name, topic, position)
values ('watch-together', 'watch-together', 'Watch YouTube videos together and talk about them in English.', 20)
on conflict (id) do nothing;

create table if not exists public.watch_items (
  id bigint generated always as identity primary key,
  yt_id text not null check (yt_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (char_length(title) between 1 and 200),
  author text not null default '' check (char_length(author) <= 120),
  suggested_by uuid references auth.users(id) on delete cascade,
  suggested_name text not null default 'Member',
  status text not null default 'suggested' check (status in ('suggested', 'queued', 'playing', 'played')),
  -- Words to listen for, chosen by a moderator.
  words text[] not null default '{}',
  -- Seconds; known once a moderator's page has opened the video.
  duration double precision check (duration is null or duration between 1 and 86400),
  created_at timestamptz not null default now(),
  played_at timestamptz
);
-- A video waits in the list only once.
create unique index if not exists watch_items_open_idx on public.watch_items (yt_id) where status in ('suggested', 'queued', 'playing');
create index if not exists watch_items_status_idx on public.watch_items (status, played_at desc);

create table if not exists public.watch_votes (
  item_id bigint not null references public.watch_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

-- One row. The place in the video now = position + (now - at) * rate while it plays.
create table if not exists public.watch_room (
  id text primary key default 'main' check (id = 'main'),
  item_id bigint references public.watch_items(id) on delete set null,
  playing boolean not null default false,
  position double precision not null default 0,
  rate double precision not null default 1 check (rate in (0.5, 0.75, 1, 1.25)),
  at timestamptz not null default now(),
  next_at timestamptz,
  next_note text not null default '' check (char_length(next_note) <= 120)
);
insert into public.watch_room (id) values ('main') on conflict (id) do nothing;

-- The room is open to the people who can read its channel, and closed when that is archived.
create or replace function public.watch_open()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from public.chat_channels c where c.id = 'watch-together' and not c.archived and public.chat_has_role(c.read_role));
$$;

alter table public.watch_items enable row level security;
alter table public.watch_votes enable row level security;
alter table public.watch_room enable row level security;
drop policy if exists "members read watch items" on public.watch_items;
create policy "members read watch items" on public.watch_items for select to authenticated using ((select public.watch_open()));
drop policy if exists "members read watch votes" on public.watch_votes;
create policy "members read watch votes" on public.watch_votes for select to authenticated using ((select public.watch_open()));
drop policy if exists "members read watch room" on public.watch_room;
create policy "members read watch room" on public.watch_room for select to authenticated using ((select public.watch_open()));
revoke all on public.watch_items, public.watch_votes, public.watch_room from anon, authenticated;
grant select on public.watch_items, public.watch_votes, public.watch_room to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.watch_items; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.watch_votes; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.watch_room; exception when duplicate_object then null; end;
end $$;

-- The server's clock, so every page counts from the same time.
create or replace function public.watch_now()
returns timestamptz language sql volatile set search_path = public as $$ select clock_timestamp(); $$;

create or replace function public.watch_host()
returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  if not public.chat_can_moderate() or not public.watch_open() then raise exception 'not allowed' using errcode = '42501'; end if;
  return auth.uid();
end $$;

create or replace function public.watch_position(r public.watch_room)
returns double precision language sql stable set search_path = public as $$
  select greatest(0, case when r.playing then r.position + extract(epoch from (now() - r.at)) * r.rate else r.position end);
$$;

-- Internal: put a video on (or nothing), and let the bot say so in the room's chat.
create or replace function public.watch_start(p_item bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v public.watch_items; v_old bigint;
begin
  select item_id into v_old from public.watch_room where id = 'main' for update;
  update public.watch_items set status = 'played', played_at = now() where status = 'playing' and id is distinct from p_item;
  if p_item is null then
    update public.watch_room set item_id = null, playing = false, position = 0, rate = 1, at = now() where id = 'main';
    return;
  end if;
  update public.watch_items set status = 'playing', played_at = now() where id = p_item returning * into v;
  if v.id is null then raise exception 'no video' using errcode = 'P0001'; end if;
  update public.watch_room set item_id = v.id, playing = true, position = 0, rate = 1, at = now(), next_at = null, next_note = '' where id = 'main';
  if v_old is distinct from v.id then
    insert into public.chat_messages (channel, author_name, body, embed)
    values ('watch-together', 'MIMO', 'Now playing: ' || v.title, jsonb_build_object('kind', 'watch', 'title', v.title, 'words', to_jsonb(v.words)));
  end if;
end $$;

-- Internal: the queued video with the most votes; the oldest one if they are equal.
create or replace function public.watch_next_item()
returns bigint language sql stable security definer set search_path = public as $$
  select i.id from public.watch_items i left join public.watch_votes v on v.item_id = i.id
  where i.status = 'queued' group by i.id order by count(v.user_id) desc, i.created_at, i.id limit 1;
$$;

-- Only MIMO's server calls this, after YouTube has confirmed the video and its title.
create or replace function public.watch_suggest(p_user uuid, p_yt text, p_title text, p_author text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  c public.chat_channels;
  v_dev boolean;
  v_mod boolean;
  v_name text;
  v_title text := left(btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')), 200);
  v_id bigint;
begin
  if not exists (select 1 from auth.users u where u.id = p_user and (u.banned_until is null or u.banned_until < now())) then raise exception 'sign in' using errcode = '42501'; end if;
  if exists (select 1 from public.chat_timeouts t where t.user_id = p_user and t.until > now()) then raise exception 'muted' using errcode = 'P0001'; end if;
  v_dev := exists (select 1 from auth.users u join public.developers d on d.email = lower(coalesce(u.email, '')) where u.id = p_user);
  v_mod := v_dev or exists (select 1 from public.chat_member_roles m join public.chat_roles r on r.id = m.role_id where m.user_id = p_user and r.can_moderate);
  select * into c from public.chat_channels where id = 'watch-together';
  if c.id is null or c.archived
     or (not v_dev and exists (select 1 from unnest(array[c.read_role, c.write_role]) x where x is not null
         and not exists (select 1 from public.chat_member_roles m where m.user_id = p_user and m.role_id = x))) then
    raise exception 'bad channel' using errcode = 'P0001';
  end if;
  if v_title = '' then raise exception 'no video' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_title) or public.chat_text_bad(p_author) then raise exception 'not suitable' using errcode = 'P0001'; end if;
  if exists (select 1 from public.watch_items where yt_id = p_yt and status in ('suggested', 'queued', 'playing')) then raise exception 'in the list' using errcode = 'P0001'; end if;
  if not v_mod and (select count(*) from public.watch_items where suggested_by = p_user and status = 'suggested') >= 3 then raise exception 'three videos' using errcode = 'P0001'; end if;
  if (select count(*) from public.watch_items where status in ('suggested', 'queued')) >= 100 then raise exception 'list full' using errcode = 'P0001'; end if;
  select i.name into v_name from public.chat_identity(p_user) i;
  insert into public.watch_items (yt_id, title, author, suggested_by, suggested_name, status)
  values (p_yt, v_title, left(btrim(coalesce(p_author, '')), 120), p_user, coalesce(v_name, 'Member'), case when v_mod then 'queued' else 'suggested' end)
  returning id into v_id;
  insert into public.watch_votes (item_id, user_id) values (v_id, p_user);
  return v_id;
exception when unique_violation then
  raise exception 'in the list' using errcode = 'P0001';
end $$;

create or replace function public.watch_vote(p_id bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer();
begin
  if not public.watch_open() or not exists (select 1 from public.watch_items where id = p_id and status in ('suggested', 'queued')) then raise exception 'no video' using errcode = 'P0001'; end if;
  delete from public.watch_votes where item_id = p_id and user_id = uid;
  if found then return false; end if;
  insert into public.watch_votes (item_id, user_id) values (p_id, uid) on conflict do nothing;
  return true;
end $$;

-- Your own suggestion while it waits, or any video for a moderator (never the one that plays).
create or replace function public.watch_remove(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  delete from public.watch_items where id = p_id and status <> 'playing'
    and ((suggested_by = auth.uid() and status = 'suggested') or (public.chat_can_moderate() and public.watch_open()));
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end $$;

create or replace function public.watch_approve(p_id bigint, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.watch_host();
  update public.watch_items set status = case when p_on then 'queued' else 'suggested' end where id = p_id and status in ('suggested', 'queued');
  if not found then raise exception 'no video' using errcode = 'P0001'; end if;
end $$;

create or replace function public.watch_words(p_id bigint, p_words text[])
returns void language plpgsql security definer set search_path = public as $$
declare v text[];
begin
  perform public.watch_host();
  select coalesce(array_agg(w order by i), '{}') into v from (
    select lower(btrim(x)) w, min(i) i from unnest(coalesce(p_words, '{}')) with ordinality t(x, i) where btrim(coalesce(x, '')) <> '' group by 1 order by 2 limit 8) s;
  if exists (select 1 from unnest(v) w where char_length(w) > 40 or public.chat_text_bad(w)) then raise exception 'bad words' using errcode = 'P0001'; end if;
  update public.watch_items set words = v where id = p_id;
  if not found then raise exception 'no video' using errcode = 'P0001'; end if;
end $$;

create or replace function public.watch_play(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.watch_host();
  if exists (select 1 from public.watch_items a join public.watch_items b on b.yt_id = a.yt_id and b.id <> a.id
             where a.id = p_id and a.status = 'played' and b.status in ('suggested', 'queued')) then
    raise exception 'in the list' using errcode = 'P0001';
  end if;
  perform public.watch_start(p_id);
end $$;

-- Play, pause, jump and speed for everyone. p_item stops a late tap from moving the next video.
create or replace function public.watch_control(p_item bigint, p_action text, p_value double precision default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.watch_room; v_pos double precision; v_len double precision;
begin
  perform public.watch_host();
  select * into r from public.watch_room where id = 'main' for update;
  if r.item_id is null or r.item_id is distinct from p_item then raise exception 'no video' using errcode = 'P0001'; end if;
  select duration into v_len from public.watch_items where id = r.item_id;
  v_pos := public.watch_position(r);
  if p_action = 'play' then r.playing := true;
  elsif p_action = 'pause' then r.playing := false;
  elsif p_action = 'seek' and p_value is not null and p_value between 0 and 86400 then v_pos := p_value;
  elsif p_action = 'rate' and p_value in (0.5, 0.75, 1, 1.25) then r.rate := p_value;
  else raise exception 'bad action' using errcode = 'P0001';
  end if;
  update public.watch_room set playing = r.playing, rate = r.rate, position = least(v_pos, coalesce(v_len, v_pos)), at = now() where id = 'main';
end $$;

create or replace function public.watch_skip(p_item bigint, p_stop boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  perform public.watch_host();
  select item_id into v from public.watch_room where id = 'main' for update;
  if v is distinct from p_item then return; end if;
  perform public.watch_start(case when p_stop then null else public.watch_next_item() end);
end $$;

create or replace function public.watch_length(p_item bigint, p_seconds double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.watch_host();
  update public.watch_items set duration = p_seconds where id = p_item and duration is null and p_seconds between 1 and 86400;
end $$;

-- Any page may say "it's over"; the server checks that with its own clock, and only the first one counts.
create or replace function public.watch_ended(p_item bigint)
returns void language plpgsql security definer set search_path = public as $$
declare r public.watch_room; v_len double precision;
begin
  if not public.watch_open() then return; end if;
  select * into r from public.watch_room where id = 'main' for update;
  if r.item_id is null or r.item_id is distinct from p_item or not r.playing then return; end if;
  select duration into v_len from public.watch_items where id = r.item_id;
  if v_len is null or public.watch_position(r) < v_len - 1 then return; end if;
  perform public.watch_start(public.watch_next_item());
end $$;

create or replace function public.watch_schedule(p_at timestamptz, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.watch_host();
  if p_at is not null and (p_at < now() or p_at > now() + interval '60 days') then raise exception 'bad time' using errcode = 'P0001'; end if;
  if public.chat_text_bad(p_note) then raise exception 'kind words' using errcode = 'P0001'; end if;
  update public.watch_room set next_at = p_at, next_note = case when p_at is null then '' else left(btrim(coalesce(p_note, '')), 120) end where id = 'main';
end $$;

revoke all on function public.watch_open(), public.watch_now(), public.watch_host(), public.watch_position(public.watch_room), public.watch_start(bigint), public.watch_next_item(),
  public.watch_suggest(uuid, text, text, text), public.watch_vote(bigint), public.watch_remove(bigint), public.watch_approve(bigint, boolean), public.watch_words(bigint, text[]),
  public.watch_play(bigint), public.watch_control(bigint, text, double precision), public.watch_skip(bigint, boolean), public.watch_length(bigint, double precision),
  public.watch_ended(bigint), public.watch_schedule(timestamptz, text) from public, anon, authenticated;
grant execute on function public.watch_open(), public.watch_now(), public.watch_vote(bigint), public.watch_remove(bigint), public.watch_approve(bigint, boolean), public.watch_words(bigint, text[]),
  public.watch_play(bigint), public.watch_control(bigint, text, double precision), public.watch_skip(bigint, boolean), public.watch_length(bigint, double precision),
  public.watch_ended(bigint), public.watch_schedule(timestamptz, text) to authenticated;
grant execute on function public.watch_suggest(uuid, text, text, text) to service_role;
