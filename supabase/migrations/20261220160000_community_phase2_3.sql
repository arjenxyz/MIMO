-- Community phase 2 and 3.
-- Phase 2: channels and roles the developer manages, and community settings for the bot.
-- Phase 3: direct messages that open only after the other person accepts a request.
-- Nothing is deleted; #general and #english-practice and their messages stay as they are.

-- Roles ------------------------------------------------------------------------------------
create table if not exists public.chat_roles (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(name) between 1 and 30),
  color text not null default '#3b5bdb' check (color ~ '^#[0-9a-fA-F]{6}$'),
  position integer not null default 0,
  can_pin boolean not null default false,
  can_moderate boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.chat_member_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id bigint not null references public.chat_roles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

-- A channel open to a role: null means every signed-in member.
create or replace function public.chat_has_role(p_role bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select p_role is null
    or public.is_developer()
    or exists (select 1 from public.chat_member_roles m where m.user_id = auth.uid() and m.role_id = p_role);
$$;
create or replace function public.chat_can_moderate()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_developer() or exists (
    select 1 from public.chat_member_roles m join public.chat_roles r on r.id = m.role_id
    where m.user_id = auth.uid() and r.can_moderate);
$$;
create or replace function public.chat_can_pin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.chat_can_moderate() or exists (
    select 1 from public.chat_member_roles m join public.chat_roles r on r.id = m.role_id
    where m.user_id = auth.uid() and r.can_pin);
$$;

-- Channels -----------------------------------------------------------------------------------
create table if not exists public.chat_channels (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,29}$'),
  name text not null check (char_length(name) between 2 and 30),
  topic text not null default '' check (char_length(topic) <= 200),
  position integer not null default 0,
  archived boolean not null default false,
  read_role bigint references public.chat_roles(id) on delete set null,
  write_role bigint references public.chat_roles(id) on delete set null,
  created_at timestamptz not null default now()
);
insert into public.chat_channels (id, name, topic, position) values
  ('general', 'general', 'Talk with other MIMO learners. Signed-in members only.', 1),
  ('english-practice', 'english-practice', 'Practise your English together. Mistakes are welcome.', 2)
on conflict (id) do nothing;

alter table public.chat_messages drop constraint if exists chat_messages_channel_check;
alter table public.chat_messages add constraint chat_messages_channel_fkey foreign key (channel) references public.chat_channels(id);

alter table public.chat_roles enable row level security;
alter table public.chat_member_roles enable row level security;
alter table public.chat_channels enable row level security;
-- Names, colours and channel names are shown to everyone, like the member list.
create policy "everyone reads roles" on public.chat_roles for select using (true);
create policy "everyone reads member roles" on public.chat_member_roles for select using (true);
create policy "channels you may read" on public.chat_channels for select using (read_role is null or public.chat_has_role(read_role));
revoke insert, update, delete on public.chat_roles, public.chat_member_roles, public.chat_channels from anon, authenticated;
grant select on public.chat_roles, public.chat_member_roles, public.chat_channels to anon, authenticated;

-- Reading a message follows its channel's reading role.
drop policy if exists "members read messages" on public.chat_messages;
create policy "members read messages" on public.chat_messages for select to authenticated
  using (exists (select 1 from public.chat_channels c where c.id = channel and public.chat_has_role(c.read_role)));
drop policy if exists "members read reactions" on public.chat_reactions;
create policy "members read reactions" on public.chat_reactions for select to authenticated
  using (exists (select 1 from public.chat_messages m where m.id = message_id));
drop policy if exists "developer reads reports" on public.chat_reports;
create policy "moderators read reports" on public.chat_reports for select to authenticated using (public.chat_can_moderate());

alter table public.admin_actions drop constraint if exists admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action = any (array['delete', 'ban', 'unban', 'email_ban', 'email_unban', 'mute', 'unmute', 'pin', 'unpin', 'delete_message',
    'close_report', 'ticket_close', 'channel', 'role', 'role_give', 'role_take', 'settings', 'delete_dm']));

create or replace function public.chat_post(p_channel text, p_body text, p_reply_to bigint default null, p_thread_root bigint default null, p_mentions uuid[] default '{}')
returns bigint language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.chat_writer();
  v_body text := btrim(coalesce(p_body, ''));
  v_name text;
  v_avatar text;
  v_id bigint;
  v_root public.chat_messages;
  v_reply public.chat_messages;
  c public.chat_channels;
  m uuid;
begin
  select * into c from public.chat_channels where id = p_channel;
  if c.id is null or c.archived or not public.chat_has_role(c.read_role) or not public.chat_has_role(c.write_role) then
    raise exception 'bad channel' using errcode = 'P0001';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then raise exception 'length' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if (select count(*) from public.chat_messages where author_id = uid and created_at > now() - interval '30 seconds') >= 5
     or (select count(*) from public.chat_messages where author_id = uid and created_at > now() - interval '5 minutes') >= 25 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  if p_thread_root is not null then
    select * into v_root from public.chat_messages where id = p_thread_root;
    if v_root.id is null or v_root.thread_root is not null or v_root.channel <> p_channel then raise exception 'no thread' using errcode = 'P0001'; end if;
  end if;
  if p_reply_to is not null then
    select * into v_reply from public.chat_messages where id = p_reply_to;
    if v_reply.id is null or v_reply.channel <> p_channel then raise exception 'no message' using errcode = 'P0001'; end if;
  end if;
  select i.name, i.avatar into v_name, v_avatar from public.chat_identity(uid) i;
  insert into public.chat_messages (channel, author_id, author_name, author_avatar, body, reply_to, thread_root)
  values (p_channel, uid, coalesce(v_name, 'Member'), v_avatar, v_body, p_reply_to, p_thread_root)
  returning id into v_id;
  if v_reply.id is not null and v_reply.author_id <> uid then
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select v_reply.author_id, v_id, 'reply', coalesce(v_name, 'Member')
    where not exists (select 1 from public.chat_blocks b where b.blocker_id = v_reply.author_id and b.blocked_id = uid);
  end if;
  if v_root.id is not null and v_root.author_id <> uid and v_root.author_id is distinct from v_reply.author_id then
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select v_root.author_id, v_id, 'reply', coalesce(v_name, 'Member')
    where not exists (select 1 from public.chat_blocks b where b.blocker_id = v_root.author_id and b.blocked_id = uid);
  end if;
  foreach m in array (select array(select distinct x from unnest(coalesce(p_mentions, '{}')) x limit 5)) loop
    if m = uid or m = v_reply.author_id or m = v_root.author_id then continue; end if;
    -- Only people who can read the channel hear about it.
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select u.id, v_id, 'mention', coalesce(v_name, 'Member') from auth.users u
    where u.id = m
      and not exists (select 1 from public.chat_blocks b where b.blocker_id = m and b.blocked_id = uid)
      and (c.read_role is null or exists (select 1 from public.chat_member_roles r where r.user_id = m and r.role_id = c.read_role)
           or exists (select 1 from public.developers d where d.email = lower(coalesce(u.email, ''))));
  end loop;
  return v_id;
end $$;

create or replace function public.chat_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v public.chat_messages;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  delete from public.chat_messages where id = p_id and (author_id = uid or public.chat_can_moderate()) returning * into v;
  if v.id is null then raise exception 'not yours' using errcode = '42501'; end if;
  if v.author_id <> uid then perform public.log_admin('delete_message', v.author_id, v.author_name); end if;
end $$;

create or replace function public.chat_pin(p_id bigint, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v public.chat_messages;
begin
  if not public.chat_can_pin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.chat_messages set pinned = p_on where id = p_id returning * into v;
  if v.id is not null then perform public.log_admin(case when p_on then 'pin' else 'unpin' end, v.author_id, v.author_name); end if;
end $$;

create or replace function public.chat_close_report(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v public.chat_reports;
begin
  if not public.chat_can_moderate() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.chat_reports set status = 'closed', closed_at = now() where id = p_id and status = 'open' returning * into v;
  if v.id is not null then perform public.log_admin('close_report', v.reported_user, v.reported_name); end if;
end $$;

create or replace function public.chat_timeout(p_user uuid, p_minutes integer, p_reason text default null)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.chat_can_moderate() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'not you' using errcode = 'P0001'; end if;
  if exists (select 1 from auth.users u join public.developers d on d.email = lower(coalesce(u.email, '')) where u.id = p_user) then
    raise exception 'developer' using errcode = '42501';
  end if;
  -- A moderator can't mute another moderator; only the developer can.
  if not public.is_developer() and exists (
    select 1 from public.chat_member_roles m join public.chat_roles r on r.id = m.role_id where m.user_id = p_user and r.can_moderate) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(p_minutes, 0) <= 0 then
    delete from public.chat_timeouts where user_id = p_user;
  else
    insert into public.chat_timeouts (user_id, until, reason) values (p_user, now() + make_interval(mins => least(p_minutes, 60 * 24 * 30)), left(p_reason, 300))
    on conflict (user_id) do update set until = excluded.until, reason = excluded.reason, created_at = now();
  end if;
  insert into public.admin_actions (action, target_id, target_name, done_by_email)
  select case when coalesce(p_minutes, 0) <= 0 then 'unmute' else 'mute' end, p_user, i.name, lower(coalesce(auth.jwt() ->> 'email', ''))
  from public.chat_identity(p_user) i;
end $$;
drop policy if exists "own timeout or developer" on public.chat_timeouts;
create policy "own timeout or moderator" on public.chat_timeouts for select to authenticated using (user_id = auth.uid() or public.chat_can_moderate());

-- Developer tools for channels and roles.
create or replace function public.channel_save(p_id text, p_name text, p_topic text, p_position integer, p_archived boolean, p_read_role bigint, p_write_role bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_id text := lower(btrim(coalesce(p_id, '')));
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if v_id in ('announcements', 'updates', 'word-of-the-day', 'support', 'system-logs', 'reports', 'suggestions', 'audit-log', 'tickets', 'dm') then
    raise exception 'reserved' using errcode = 'P0001';
  end if;
  if public.chat_text_bad(p_name) or public.chat_text_bad(p_topic) then raise exception 'kind words' using errcode = 'P0001'; end if;
  insert into public.chat_channels (id, name, topic, position, archived, read_role, write_role)
  values (v_id, btrim(p_name), btrim(coalesce(p_topic, '')), coalesce(p_position, 0), coalesce(p_archived, false), p_read_role, p_write_role)
  on conflict (id) do update set name = excluded.name, topic = excluded.topic, position = excluded.position,
    archived = excluded.archived, read_role = excluded.read_role, write_role = excluded.write_role;
  perform public.log_admin('channel', null, '#' || v_id);
end $$;

create or replace function public.role_save(p_id bigint, p_name text, p_color text, p_position integer, p_can_pin boolean, p_can_moderate boolean)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if public.chat_text_bad(p_name) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if p_id is null then
    insert into public.chat_roles (name, color, position, can_pin, can_moderate)
    values (btrim(p_name), p_color, coalesce(p_position, 0), coalesce(p_can_pin, false), coalesce(p_can_moderate, false)) returning id into v_id;
  else
    update public.chat_roles set name = btrim(p_name), color = p_color, position = coalesce(p_position, 0),
      can_pin = coalesce(p_can_pin, false), can_moderate = coalesce(p_can_moderate, false) where id = p_id returning id into v_id;
  end if;
  perform public.log_admin('role', null, btrim(p_name));
  return v_id;
end $$;

create or replace function public.role_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.chat_roles where id = p_id returning name into v_name;
  if v_name is not null then perform public.log_admin('role', null, v_name || ' (removed)'); end if;
end $$;

create or replace function public.role_give(p_user uuid, p_role bigint, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  select name into v_role from public.chat_roles where id = p_role;
  if v_role is null then raise exception 'no role' using errcode = 'P0001'; end if;
  if p_on then
    insert into public.chat_member_roles (user_id, role_id) values (p_user, p_role) on conflict do nothing;
  else
    delete from public.chat_member_roles where user_id = p_user and role_id = p_role;
  end if;
  insert into public.admin_actions (action, target_id, target_name, target_pattern, done_by_email)
  select case when p_on then 'role_give' else 'role_take' end, p_user, i.name, v_role, lower(coalesce(auth.jwt() ->> 'email', ''))
  from public.chat_identity(p_user) i;
end $$;

-- Community settings: the bot, the welcome line and direct messages, in one public flag.
insert into public.app_flags (key, value) values
  ('community_settings', '{"wotd_on": true, "wotd_hour": 9, "updates_on": true, "welcome": "", "dm_on": true}'::jsonb)
on conflict (key) do nothing;

create or replace function public.community_settings_save(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  v := jsonb_build_object(
    'wotd_on', coalesce((p ->> 'wotd_on')::boolean, true),
    'wotd_hour', greatest(0, least(23, coalesce((p ->> 'wotd_hour')::int, 9))),
    'updates_on', coalesce((p ->> 'updates_on')::boolean, true),
    'welcome', left(btrim(coalesce(p ->> 'welcome', '')), 500),
    'dm_on', coalesce((p ->> 'dm_on')::boolean, true));
  if public.chat_text_bad(v ->> 'welcome') then raise exception 'kind words' using errcode = 'P0001'; end if;
  insert into public.app_flags (key, value) values ('community_settings', v)
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.log_admin('settings', null, 'community settings');
end $$;

create or replace function public.dm_on()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> 'dm_on')::boolean from public.app_flags where key = 'community_settings'), true);
$$;

-- Direct messages ------------------------------------------------------------------------------
create table if not exists public.dm_conversations (
  id bigint generated always as identity primary key,
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  name_a text not null,
  name_b text not null,
  requested_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz,
  unique (user_a, user_b),
  check (user_a < user_b)
);
create table if not exists public.dm_messages (
  id bigint generated always as identity primary key,
  conversation_id bigint not null references public.dm_conversations(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists dm_messages_conversation_idx on public.dm_messages (conversation_id, created_at);
create table if not exists public.dm_reports (
  id bigint generated always as identity primary key,
  message_id bigint references public.dm_messages(id) on delete set null,
  message_body text not null,
  reported_user uuid references auth.users(id) on delete set null,
  reported_name text not null,
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 300),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (message_id, reporter_id)
);
create table if not exists public.dm_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  allow boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.dm_conversations enable row level security;
alter table public.dm_messages enable row level security;
alter table public.dm_reports enable row level security;
alter table public.dm_settings enable row level security;
-- Only the two people in a conversation can read it. Not even the developer.
create policy "the two people" on public.dm_conversations for select to authenticated using (auth.uid() in (user_a, user_b));
create policy "the two people, once accepted" on public.dm_messages for select to authenticated
  using (exists (select 1 from public.dm_conversations c where c.id = conversation_id and c.status = 'accepted' and auth.uid() in (c.user_a, c.user_b)));
create policy "moderators read dm reports" on public.dm_reports for select to authenticated using (public.chat_can_moderate());
create policy "own dm setting" on public.dm_settings for select to authenticated using (user_id = auth.uid());
revoke all on public.dm_conversations, public.dm_messages, public.dm_reports, public.dm_settings from anon;
revoke insert, update, delete on public.dm_conversations, public.dm_messages, public.dm_reports, public.dm_settings from authenticated;
grant select on public.dm_conversations, public.dm_messages, public.dm_reports, public.dm_settings to authenticated;

alter table public.chat_notifications add column if not exists conversation_id bigint references public.dm_conversations(id) on delete cascade;
alter table public.chat_notifications drop constraint if exists chat_notifications_kind_check;
alter table public.chat_notifications add constraint chat_notifications_kind_check check (kind in ('mention', 'reply', 'ticket', 'dm_request', 'dm_accepted', 'dm'));
alter table public.chat_notifications drop constraint if exists chat_notifications_target_check;
alter table public.chat_notifications add constraint chat_notifications_target_check
  check (message_id is not null or ticket_id is not null or conversation_id is not null);

create or replace function public.dm_blocked(p_x uuid, p_y uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chat_blocks b where (b.blocker_id = p_x and b.blocked_id = p_y) or (b.blocker_id = p_y and b.blocked_id = p_x));
$$;

create or replace function public.dm_request(p_user uuid)
returns bigint language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := public.chat_writer();
  lo uuid; hi uuid;
  c public.dm_conversations;
  me_name text; them_name text;
begin
  if not public.dm_on() then raise exception 'dm off' using errcode = 'P0001'; end if;
  if p_user is null or p_user = uid then raise exception 'not you' using errcode = 'P0001'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user and (u.banned_until is null or u.banned_until <= now())) then
    raise exception 'not available' using errcode = 'P0001';
  end if;
  if public.dm_blocked(uid, p_user) or exists (select 1 from public.dm_settings s where s.user_id = p_user and not s.allow) then
    raise exception 'not available' using errcode = 'P0001';
  end if;
  lo := least(uid, p_user); hi := greatest(uid, p_user);
  select * into c from public.dm_conversations where user_a = lo and user_b = hi;
  if c.id is not null then
    if c.status = 'accepted' or (c.status = 'pending' and c.requested_by = uid) then return c.id; end if;
    if c.status = 'pending' then
      -- They asked you first: asking back accepts.
      update public.dm_conversations set status = 'accepted', updated_at = now() where id = c.id;
      return c.id;
    end if;
    raise exception 'not available' using errcode = 'P0001';
  end if;
  if (select count(*) from public.dm_conversations where requested_by = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  select i.name into me_name from public.chat_identity(uid) i;
  select i.name into them_name from public.chat_identity(p_user) i;
  insert into public.dm_conversations (user_a, user_b, name_a, name_b, requested_by)
  values (lo, hi, case when lo = uid then me_name else them_name end, case when hi = uid then me_name else them_name end, uid)
  returning * into c;
  insert into public.chat_notifications (user_id, conversation_id, kind, actor_name) values (p_user, c.id, 'dm_request', coalesce(me_name, 'Member'));
  return c.id;
end $$;

create or replace function public.dm_respond(p_id bigint, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c public.dm_conversations;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  select * into c from public.dm_conversations where id = p_id;
  if c.id is null or uid not in (c.user_a, c.user_b) or c.requested_by = uid or c.status <> 'pending' then
    raise exception 'not yours' using errcode = '42501';
  end if;
  update public.dm_conversations set status = case when p_accept then 'accepted' else 'declined' end, updated_at = now() where id = c.id;
  if p_accept then
    insert into public.chat_notifications (user_id, conversation_id, kind, actor_name)
    values (c.requested_by, c.id, 'dm_accepted', case when uid = c.user_a then c.name_a else c.name_b end);
  end if;
end $$;

create or replace function public.dm_send(p_id bigint, p_body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.chat_writer();
  v_body text := btrim(coalesce(p_body, ''));
  c public.dm_conversations;
  other uuid;
  v_id bigint;
begin
  if not public.dm_on() then raise exception 'dm off' using errcode = 'P0001'; end if;
  select * into c from public.dm_conversations where id = p_id;
  if c.id is null or uid not in (c.user_a, c.user_b) then raise exception 'not yours' using errcode = '42501'; end if;
  if c.status <> 'accepted' then raise exception 'not accepted' using errcode = 'P0001'; end if;
  other := case when uid = c.user_a then c.user_b else c.user_a end;
  if public.dm_blocked(uid, other) then raise exception 'not available' using errcode = 'P0001'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then raise exception 'length' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if (select count(*) from public.dm_messages where author_id = uid and created_at > now() - interval '30 seconds') >= 8
     or (select count(*) from public.dm_messages where author_id = uid and created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  insert into public.dm_messages (conversation_id, author_id, body) values (c.id, uid, v_body) returning id into v_id;
  update public.dm_conversations set last_message_at = now(), updated_at = now() where id = c.id;
  -- One unread note per conversation is enough.
  insert into public.chat_notifications (user_id, conversation_id, kind, actor_name)
  select other, c.id, 'dm', case when uid = c.user_a then c.name_a else c.name_b end
  where not exists (select 1 from public.chat_notifications n where n.user_id = other and n.conversation_id = c.id and n.kind = 'dm' and n.read_at is null);
  return v_id;
end $$;

create or replace function public.dm_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v public.dm_messages;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  -- Your own message, or a reported one for a moderator.
  delete from public.dm_messages m where m.id = p_id and (m.author_id = uid
    or (public.chat_can_moderate() and exists (select 1 from public.dm_reports r where r.message_id = m.id)))
  returning * into v;
  if v.id is null then raise exception 'not yours' using errcode = '42501'; end if;
  if v.author_id is distinct from uid then
    perform public.log_admin('delete_dm', v.author_id, (select i.name from public.chat_identity(v.author_id) i));
  end if;
end $$;

create or replace function public.dm_report(p_id bigint, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v public.dm_messages; c public.dm_conversations;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  select * into v from public.dm_messages where id = p_id;
  select * into c from public.dm_conversations where id = v.conversation_id;
  if v.id is null or uid not in (c.user_a, c.user_b) or v.author_id = uid then raise exception 'not yours' using errcode = '42501'; end if;
  if (select count(*) from public.dm_reports where reporter_id = uid and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  insert into public.dm_reports (message_id, message_body, reported_user, reported_name, reporter_id, reason)
  values (v.id, v.body, v.author_id, case when v.author_id = c.user_a then c.name_a else c.name_b end, uid, left(coalesce(nullif(btrim(p_reason), ''), 'Other'), 300))
  on conflict (message_id, reporter_id) do nothing;
end $$;

create or replace function public.dm_close_report(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v public.dm_reports;
begin
  if not public.chat_can_moderate() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.dm_reports set status = 'closed', closed_at = now() where id = p_id and status = 'open' returning * into v;
  if v.id is not null then perform public.log_admin('close_report', v.reported_user, v.reported_name); end if;
end $$;

create or replace function public.dm_settings_save(p_allow boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  insert into public.dm_settings (user_id, allow) values (auth.uid(), coalesce(p_allow, true))
  on conflict (user_id) do update set allow = excluded.allow, updated_at = now();
end $$;

revoke all on function public.channel_save(text, text, text, integer, boolean, bigint, bigint), public.role_save(bigint, text, text, integer, boolean, boolean),
  public.role_delete(bigint), public.role_give(uuid, bigint, boolean), public.community_settings_save(jsonb),
  public.dm_request(uuid), public.dm_respond(bigint, boolean), public.dm_send(bigint, text), public.dm_delete(bigint), public.dm_report(bigint, text),
  public.dm_close_report(bigint), public.dm_settings_save(boolean), public.dm_blocked(uuid, uuid) from public, anon;
grant execute on function public.channel_save(text, text, text, integer, boolean, bigint, bigint), public.role_save(bigint, text, text, integer, boolean, boolean),
  public.role_delete(bigint), public.role_give(uuid, bigint, boolean), public.community_settings_save(jsonb),
  public.dm_request(uuid), public.dm_respond(bigint, boolean), public.dm_send(bigint, text), public.dm_delete(bigint), public.dm_report(bigint, text),
  public.dm_close_report(bigint), public.dm_settings_save(boolean) to authenticated;
revoke all on function public.dm_blocked(uuid, uuid) from authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.chat_channels; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.chat_member_roles; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.dm_conversations; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.dm_messages; exception when duplicate_object then null; end;
end $$;
