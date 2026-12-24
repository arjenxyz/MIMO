-- Voice rooms: a member makes a room, others come in and talk. The sound goes straight from member to member
-- and never touches this database. Here is only who is in which room, the short notes two devices swap to find
-- each other (deleted within minutes), and the room's own chat.
-- Nobody reads these tables directly, except their own notes and the chat of the room they are in: voice_list()
-- answers with what this member may see. An empty room is deleted after a minute, with everything in it.

create table if not exists public.voice_rooms (
  id text primary key check (id ~ '^[0-9a-f]{32}$'),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  open boolean not null default true,
  code text not null unique default public.watch_new_code(),
  created_at timestamptz not null default now(),
  -- Since when nobody is inside.
  empty_at timestamptz default now()
);
create index if not exists voice_rooms_owner_idx on public.voice_rooms (owner_id);
-- One row is one visit: coming in again makes a new number, and the devices use it as their address.
create table if not exists public.voice_members (
  id bigint generated always as identity primary key,
  room_id text not null references public.voice_rooms(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null,
  muted boolean not null default false,
  deaf boolean not null default false,
  -- Muted by the room admin or a moderator: everybody's device plays nothing from this member.
  silenced boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists voice_members_room_idx on public.voice_members (room_id, id);
-- Signs of life, apart, so that they aren't sent to every page.
create table if not exists public.voice_seen (
  member_id bigint primary key references public.voice_members(id) on delete cascade,
  at timestamptz not null default now()
);
-- Who was let in with the code (may come back without it), and who was taken out.
create table if not exists public.voice_passes (
  room_id text not null references public.voice_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  ok boolean not null,
  silenced boolean not null default false,
  primary key (room_id, user_id)
);
create index if not exists voice_passes_user_idx on public.voice_passes (user_id);
create table if not exists public.voice_signals (
  id bigint generated always as identity primary key,
  from_member bigint not null references public.voice_members(id) on delete cascade,
  to_member bigint not null references public.voice_members(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  data text not null check (char_length(data) <= 20000),
  created_at timestamptz not null default now()
);
create index if not exists voice_signals_to_idx on public.voice_signals (to_member, id);
create index if not exists voice_signals_from_idx on public.voice_signals (from_member, created_at);
create index if not exists voice_signals_user_idx on public.voice_signals (to_user);
create table if not exists public.voice_messages (
  id bigint generated always as identity primary key,
  room_id text not null references public.voice_rooms(id) on delete cascade,
  author_id uuid references auth.users(id) on delete cascade,
  author_name text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists voice_messages_room_idx on public.voice_messages (room_id, id desc);
create index if not exists voice_messages_author_idx on public.voice_messages (author_id);
-- "Something changed, ask again." It says nothing about what.
create table if not exists public.voice_pulse (id integer primary key check (id = 1), n bigint not null default 0);
insert into public.voice_pulse (id) values (1) on conflict do nothing;

create or replace function public.voice_changed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.voice_pulse set n = n + 1 where id = 1;
  return null;
end $$;
drop trigger if exists voice_changed on public.voice_rooms;
create trigger voice_changed after insert or delete or update of name, open, owner_id on public.voice_rooms for each row execute function public.voice_changed();
drop trigger if exists voice_changed on public.voice_members;
create trigger voice_changed after insert or delete or update on public.voice_members for each row execute function public.voice_changed();
drop trigger if exists bot_watch on public.voice_messages;
create trigger bot_watch before insert on public.voice_messages for each row execute function public.bot_watch();

create or replace function public.voice_in(p_room text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.voice_members m where m.room_id = p_room and m.user_id = auth.uid());
$$;

alter table public.voice_rooms enable row level security;
alter table public.voice_members enable row level security;
alter table public.voice_seen enable row level security;
alter table public.voice_passes enable row level security;
alter table public.voice_signals enable row level security;
alter table public.voice_messages enable row level security;
alter table public.voice_pulse enable row level security;
revoke all on public.voice_rooms, public.voice_members, public.voice_seen, public.voice_passes, public.voice_signals, public.voice_messages, public.voice_pulse from anon, authenticated;
grant select on public.voice_signals, public.voice_messages, public.voice_pulse to authenticated;
drop policy if exists "notes for me" on public.voice_signals;
create policy "notes for me" on public.voice_signals for select to authenticated using (to_user = (select auth.uid()));
drop policy if exists "messages in the room" on public.voice_messages;
create policy "messages in the room" on public.voice_messages for select to authenticated using (public.voice_in(room_id));
drop policy if exists "members hear of changes" on public.voice_pulse;
create policy "members hear of changes" on public.voice_pulse for select to authenticated using (true);

do $$ begin
  begin alter publication supabase_realtime add table public.voice_signals; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.voice_messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.voice_pulse; exception when duplicate_object then null; end;
end $$;

-- What this member sees: every room's name and how many are inside. Who is inside shows for open rooms and for your own.
create or replace function public.voice_list()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.j order by x.created_at, x.id), '[]'::jsonb) from (
    select r.created_at, r.id, jsonb_build_object(
      'id', r.id, 'name', r.name, 'open', r.open, 'owner', r.owner_id,
      'people', (select count(*) from public.voice_members m where m.room_id = r.id),
      'pass', r.owner_id = auth.uid() or exists (select 1 from public.voice_passes p where p.room_id = r.id and p.user_id = auth.uid() and p.ok),
      'out', exists (select 1 from public.voice_passes p where p.room_id = r.id and p.user_id = auth.uid() and not p.ok),
      'members', case when r.open or public.voice_in(r.id) then (
        select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'user', m.user_id, 'name', m.name, 'muted', m.muted, 'deaf', m.deaf, 'silenced', m.silenced) order by m.id), '[]'::jsonb)
        from public.voice_members m where m.room_id = r.id) end) j
    from public.voice_rooms r
    where auth.uid() is not null and (public.voice_in(r.id) or not public.dm_blocked(auth.uid(), r.owner_id))
    order by r.created_at limit 50) x;
$$;

-- Internal: the admin is gone, so whoever has been inside longest looks after the room. Nobody left: it waits a minute.
create or replace function public.voice_hand_over(p_room text)
returns void language plpgsql security definer set search_path = public as $$
declare v_next uuid;
begin
  select user_id into v_next from public.voice_members where room_id = p_room order by id limit 1;
  if v_next is null then
    update public.voice_rooms set empty_at = now() where id = p_room and empty_at is null;
  else
    update public.voice_rooms r set owner_id = v_next where r.id = p_room
      and not exists (select 1 from public.voice_members m where m.room_id = r.id and m.user_id = r.owner_id);
  end if;
end $$;

create or replace function public.voice_sweep()
returns void language plpgsql security definer set search_path = public, auth as $$
declare v text;
begin
  delete from public.voice_members m
  where not exists (select 1 from public.voice_seen s where s.member_id = m.id and s.at > now() - interval '100 seconds')
     or exists (select 1 from public.chat_timeouts t where t.user_id = m.user_id and t.until > now())
     or exists (select 1 from auth.users u where u.id = m.user_id and u.banned_until > now());
  for v in select r.id from public.voice_rooms r
           where not exists (select 1 from public.voice_members m where m.room_id = r.id and m.user_id = r.owner_id) and r.empty_at is null
  loop perform public.voice_hand_over(v); end loop;
  delete from public.voice_rooms where empty_at < now() - interval '1 minute';
  delete from public.voice_signals where created_at < now() - interval '2 minutes';
end $$;

create or replace function public.voice_create(p_name text, p_open boolean default true)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.chat_writer();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_id text := replace(gen_random_uuid()::text, '-', '');
begin
  if char_length(v_name) not between 2 and 40 then raise exception 'room name' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_name) then raise exception 'kind words' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('voice_create'), hashtext(uid::text));
  -- One room for each member: an old one that stands empty goes away.
  delete from public.voice_rooms where owner_id = uid and empty_at is not null;
  if (select count(*) from public.voice_rooms) >= 50 then raise exception 'too many rooms' using errcode = 'P0001'; end if;
  insert into public.voice_rooms (id, owner_id, name, open) values (v_id, uid, v_name, coalesce(p_open, true));
  return v_id;
end $$;

-- Coming in, with the room or with only its code. Answers with the room and the number of this visit.
create or replace function public.voice_enter(p_room text default null, p_code text default null, p_muted boolean default false, p_deaf boolean default false)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := public.chat_writer();
  v_code text := nullif(regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'), '');
  r public.voice_rooms;
  v_pass public.voice_passes;
  v_old text;
  v_name text;
  v_id bigint;
begin
  if exists (select 1 from auth.users u where u.id = uid and u.banned_until > now()) then raise exception 'not available' using errcode = 'P0001'; end if;
  if p_room is null then select * into r from public.voice_rooms where code = v_code for update;
  else select * into r from public.voice_rooms where id = p_room for update; end if;
  -- A blocked person gets the same answer as for a room that isn't there.
  if r.id is null or public.dm_blocked(uid, r.owner_id) then raise exception '%', case when p_room is null then 'bad code' else 'no room' end using errcode = 'P0001'; end if;
  select * into v_pass from public.voice_passes where room_id = r.id and user_id = uid;
  if uid <> r.owner_id and v_code is distinct from r.code then
    if v_code is not null then raise exception 'bad code' using errcode = 'P0001'; end if;
    if v_pass.ok = false then raise exception 'taken out' using errcode = 'P0001'; end if;
    if not r.open and v_pass.ok is null then raise exception 'bad code' using errcode = 'P0001'; end if;
  end if;
  if (select count(*) from public.voice_members where room_id = r.id and user_id <> uid) >= 8 then raise exception 'room full' using errcode = 'P0001'; end if;
  if uid <> r.owner_id then
    insert into public.voice_passes (room_id, user_id, ok) values (r.id, uid, true) on conflict (room_id, user_id) do update set ok = true;
  end if;
  delete from public.voice_members where user_id = uid returning room_id into v_old;
  select i.name into v_name from public.chat_identity(uid) i;
  insert into public.voice_members (room_id, user_id, name, muted, deaf, silenced)
  values (r.id, uid, coalesce(v_name, 'Member'), coalesce(p_muted, false) or coalesce(p_deaf, false), coalesce(p_deaf, false), coalesce(v_pass.silenced, false)) returning id into v_id;
  insert into public.voice_seen (member_id) values (v_id);
  update public.voice_rooms set empty_at = null where id = r.id;
  if v_old is distinct from r.id then perform public.voice_hand_over(v_old); end if;
  return jsonb_build_object('room', r.id, 'member', v_id);
end $$;

-- p_closing: the page is closing, maybe only to load again, so the admin stays the admin until the next sweep.
create or replace function public.voice_leave(p_member bigint, p_closing boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare v_room text;
begin
  delete from public.voice_members where id = p_member and user_id = auth.uid() returning room_id into v_room;
  if v_room is null then return; end if;
  if not coalesce(p_closing, false) or not exists (select 1 from public.voice_members where room_id = v_room) then perform public.voice_hand_over(v_room); end if;
end $$;

-- "Still here." False: this visit is over (taken out, muted, another tab, or the room closed).
create or replace function public.voice_ping(p_member bigint)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.chat_timeouts t where t.user_id = auth.uid() and t.until > now()) then
    perform public.voice_leave(p_member);
    return false;
  end if;
  update public.voice_seen s set at = now() from public.voice_members m where m.id = s.member_id and m.id = p_member and m.user_id = auth.uid();
  return found;
end $$;

create or replace function public.voice_state(p_member bigint, p_muted boolean, p_deaf boolean)
returns void language sql security definer set search_path = public as $$
  update public.voice_members set muted = coalesce(p_muted, false), deaf = coalesce(p_deaf, false)
  where id = p_member and user_id = auth.uid() and (muted, deaf) is distinct from (coalesce(p_muted, false), coalesce(p_deaf, false));
$$;

-- A note from my device to another one in the same room. False: these two don't connect (one blocked the other).
create or replace function public.voice_signal(p_member bigint, p_to bigint, p_data text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_to uuid;
begin
  select b.user_id into v_to from public.voice_members a join public.voice_members b on b.room_id = a.room_id
  where a.id = p_member and a.user_id = auth.uid() and b.id = p_to and b.id <> a.id;
  if v_to is null then raise exception 'no room' using errcode = 'P0001'; end if;
  if public.dm_blocked(auth.uid(), v_to) then return false; end if;
  if (select count(*) from public.voice_signals where from_member = p_member and created_at > now() - interval '10 seconds') >= 120 then raise exception 'slow down' using errcode = 'P0001'; end if;
  insert into public.voice_signals (from_member, to_member, to_user, data) values (p_member, p_to, v_to, p_data);
  return true;
end $$;

create or replace function public.voice_code(p_room text)
returns text language sql stable security definer set search_path = public as $$
  select r.code from public.voice_rooms r where r.id = p_room and r.owner_id = auth.uid();
$$;

create or replace function public.voice_settings(p_room text, p_name text, p_open boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')); was boolean;
begin
  select open into was from public.voice_rooms where id = p_room and owner_id = uid for update;
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(v_name) not between 2 and 40 then raise exception 'room name' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_name) then raise exception 'kind words' using errcode = 'P0001'; end if;
  update public.voice_rooms set name = v_name, open = coalesce(p_open, open) where id = p_room;
  if p_open is not null and p_open <> was then
    insert into public.voice_messages (room_id, author_name, body)
    values (p_room, 'MIMO', case when p_open then 'The room is open now. Every member can come in.' else 'The room is locked now. New people need the code.' end);
  end if;
end $$;

-- Internal: the room admin or a moderator, about somebody else in the room.
create or replace function public.voice_manage(p_member bigint)
returns public.voice_members language plpgsql stable security definer set search_path = public as $$
declare m public.voice_members;
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  select * into m from public.voice_members where id = p_member;
  if m.id is null then raise exception 'not there' using errcode = 'P0001'; end if;
  if m.user_id = auth.uid() or not (public.chat_can_moderate() or exists (select 1 from public.voice_rooms r where r.id = m.room_id and r.owner_id = auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return m;
end $$;

create or replace function public.voice_kick(p_member bigint)
returns void language plpgsql security definer set search_path = public as $$
declare m public.voice_members := public.voice_manage(p_member);
begin
  insert into public.voice_passes (room_id, user_id, ok) values (m.room_id, m.user_id, false) on conflict (room_id, user_id) do update set ok = false;
  update public.voice_rooms set code = public.watch_new_code() where id = m.room_id;
  delete from public.voice_members where id = m.id;
  -- A moderator can take the admin out too.
  perform public.voice_hand_over(m.room_id);
end $$;

create or replace function public.voice_silence(p_member bigint, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare m public.voice_members := public.voice_manage(p_member);
begin
  update public.voice_members set silenced = coalesce(p_on, true) where id = m.id;
  -- Going out and in again doesn't end it.
  insert into public.voice_passes (room_id, user_id, ok, silenced) values (m.room_id, m.user_id, true, coalesce(p_on, true))
  on conflict (room_id, user_id) do update set silenced = excluded.silenced;
end $$;

alter table public.admin_actions drop constraint if exists admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check check (action in ('delete', 'ban', 'unban', 'email_ban', 'email_unban', 'mute', 'unmute', 'pin', 'unpin', 'delete_message', 'close_report', 'ticket_close',
  'channel', 'channel_new', 'channel_delete', 'category', 'category_delete', 'role', 'role_give', 'role_take', 'settings', 'delete_dm', 'watch_close', 'voice_close'));
create or replace function public.voice_close(p_room text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.voice_rooms; v_name text;
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  delete from public.voice_rooms where id = p_room and (owner_id = auth.uid() or public.chat_can_moderate()) returning * into r;
  if r.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if r.owner_id <> auth.uid() then
    select i.name into v_name from public.chat_identity(r.owner_id) i;
    perform public.log_admin('voice_close', r.owner_id, v_name);
  end if;
end $$;

create or replace function public.voice_say(p_room text, p_body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v_body text := btrim(coalesce(p_body, '')); v_name text; v_id bigint;
begin
  if p_room is null or not public.voice_in(p_room) then raise exception 'no room' using errcode = 'P0001'; end if;
  if char_length(v_body) not between 1 and 500 then raise exception 'length' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if (select count(*) from public.voice_messages where room_id = p_room and author_id = uid and created_at > now() - interval '20 seconds') >= 8 then raise exception 'slow down' using errcode = 'P0001'; end if;
  select i.name into v_name from public.chat_identity(uid) i;
  insert into public.voice_messages (room_id, author_id, author_name, body) values (p_room, uid, coalesce(v_name, 'Member'), v_body) returning id into v_id;
  return v_id;
end $$;

create or replace function public.voice_unsay(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.voice_messages m where m.id = p_id and (m.author_id = auth.uid() or exists (select 1 from public.voice_rooms r where r.id = m.room_id and r.owner_id = auth.uid()));
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end $$;

-- About a message, or about somebody who talks. Nothing is recorded, so a report about talking has only the names and the reason.
create or replace function public.voice_report(p_message bigint, p_member bigint, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v_body text; v_user uuid; v_name text;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_message is not null then
    select body, author_id, author_name into v_body, v_user, v_name from public.voice_messages where id = p_message and author_id is not null and public.voice_in(room_id);
  else
    select '(talking in “' || r.name || '”)', m.user_id, m.name into v_body, v_user, v_name
    from public.voice_members m join public.voice_rooms r on r.id = m.room_id where m.id = p_member and public.voice_in(m.room_id);
  end if;
  if v_user is null or v_user = uid then raise exception 'no message' using errcode = 'P0001'; end if;
  if (select count(*) from public.chat_reports where reporter_id = uid and created_at > now() - interval '1 hour') >= 20 then raise exception 'slow down' using errcode = 'P0001'; end if;
  insert into public.chat_reports (message_body, channel, reported_user, reported_name, reporter_id, reason)
  values (v_body, 'voice room', v_user, v_name, uid, left(coalesce(nullif(btrim(p_reason), ''), 'Other'), 300));
end $$;

revoke all on function public.voice_changed(), public.voice_in(text), public.voice_list(), public.voice_hand_over(text), public.voice_sweep(), public.voice_create(text, boolean),
  public.voice_enter(text, text, boolean, boolean), public.voice_leave(bigint, boolean), public.voice_ping(bigint), public.voice_state(bigint, boolean, boolean), public.voice_signal(bigint, bigint, text),
  public.voice_code(text), public.voice_settings(text, text, boolean), public.voice_manage(bigint), public.voice_kick(bigint), public.voice_silence(bigint, boolean), public.voice_close(text),
  public.voice_say(text, text), public.voice_unsay(bigint), public.voice_report(bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.voice_in(text), public.voice_list(), public.voice_create(text, boolean), public.voice_enter(text, text, boolean, boolean), public.voice_leave(bigint, boolean),
  public.voice_ping(bigint), public.voice_state(bigint, boolean, boolean), public.voice_signal(bigint, bigint, text), public.voice_code(text), public.voice_settings(text, text, boolean),
  public.voice_kick(bigint), public.voice_silence(bigint, boolean), public.voice_close(text), public.voice_say(text, text), public.voice_unsay(bigint), public.voice_report(bigint, bigint, text) to authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('mimo-voice-sweep', '* * * * *', 'select public.voice_sweep()');
    perform cron.schedule('mimo-voice-sweep-log', '23 3 * * *', $c$delete from cron.job_run_details where jobid in (select jobid from cron.job where jobname like 'mimo-voice-sweep%') and start_time < now() - interval '1 day'$c$);
  end if;
end $$;
