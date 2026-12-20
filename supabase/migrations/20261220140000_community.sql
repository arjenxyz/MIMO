-- Community, phase 1: chat channels for signed-in members.
-- Only signed-in accounts can read or write #general and #english-practice; guests see nothing.
-- Every write goes through the functions below, which check the account, the filter and the pace.
-- No direct messages, no uploads, no emails anywhere.

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  channel text not null check (channel in ('general', 'english-practice')),
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_avatar text,
  body text not null check (char_length(body) between 1 and 2000),
  reply_to bigint references public.chat_messages(id) on delete set null,
  thread_root bigint references public.chat_messages(id) on delete cascade,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index if not exists chat_messages_channel_idx on public.chat_messages (channel, created_at desc);
create index if not exists chat_messages_thread_idx on public.chat_messages (thread_root, created_at) where thread_root is not null;
create index if not exists chat_messages_author_idx on public.chat_messages (author_id, created_at desc);

create table if not exists public.chat_reactions (
  message_id bigint not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '🎉', '🙏', '👏', '🤔')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.chat_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id bigint not null references public.chat_messages(id) on delete cascade,
  kind text not null check (kind in ('mention', 'reply')),
  actor_name text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists chat_notifications_user_idx on public.chat_notifications (user_id, created_at desc);

create table if not exists public.chat_reports (
  id bigint generated always as identity primary key,
  message_id bigint references public.chat_messages(id) on delete set null,
  message_body text not null,
  channel text not null,
  reported_user uuid references auth.users(id) on delete set null,
  reported_name text not null,
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 300),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (message_id, reporter_id)
);

create table if not exists public.chat_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.chat_timeouts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  until timestamptz not null,
  reason text,
  created_at timestamptz not null default now()
);

alter table public.chat_messages enable row level security;
alter table public.chat_reactions enable row level security;
alter table public.chat_notifications enable row level security;
alter table public.chat_reports enable row level security;
alter table public.chat_blocks enable row level security;
alter table public.chat_timeouts enable row level security;

-- Reading: messages and reactions for signed-in members only; the rest only your own.
create policy "members read messages" on public.chat_messages for select to authenticated using (true);
create policy "members read reactions" on public.chat_reactions for select to authenticated using (true);
create policy "own notifications" on public.chat_notifications for select to authenticated using (user_id = auth.uid());
create policy "own blocks" on public.chat_blocks for select to authenticated using (blocker_id = auth.uid());
create policy "own timeout or developer" on public.chat_timeouts for select to authenticated using (user_id = auth.uid() or public.is_developer());
create policy "developer reads reports" on public.chat_reports for select to authenticated using (public.is_developer());

revoke all on public.chat_messages, public.chat_reactions, public.chat_notifications, public.chat_reports, public.chat_blocks, public.chat_timeouts from anon;
revoke insert, update, delete on public.chat_messages, public.chat_reactions, public.chat_notifications, public.chat_reports, public.chat_blocks, public.chat_timeouts from authenticated;
grant select on public.chat_messages, public.chat_reactions, public.chat_notifications, public.chat_reports, public.chat_blocks, public.chat_timeouts to authenticated;

-- The name and picture other members see: the same rule as the member list, never an email.
create or replace function public.chat_identity(p_user uuid, out name text, out avatar text)
language sql stable security definer set search_path = public, auth as $$
  select
    left(coalesce(
      nullif(btrim(l.display_name), ''),
      nullif(split_part(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')), ' ', 1), ''),
      'Member'
    ), 40),
    case
      when coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture', '') like 'https://%'
      then coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
    end
  from auth.users u left join public.learners l on l.id = u.id
  where u.id = p_user;
$$;
revoke all on function public.chat_identity(uuid) from public, anon, authenticated;

-- Rude words, Turkish and English. Same folding as live game nicknames, but read word by word,
-- so ordinary English ("I am", "I got") and Turkish ("nazik") pass.
create or replace function public.chat_text_bad(p text)
returns boolean language plpgsql immutable as $$
declare
  v_long text[] := array['orospu', 'siktir', 'sikik', 'sikis', 'sikim', 'sikiyim', 'sikerim', 'sikeyim', 'yarak', 'amcik', 'aminak', 'anani', 'ananin', 'gavat', 'kahpe', 'pezevenk', 'yavsak', 'serefsiz', 'surtuk', 'fahise', 'kaltak', 'tasak', 'godos', 'gerizekali', 'gotveren', 'gotlek', 'fuck', 'shit', 'bitch', 'cunt', 'pusy', 'ashole', 'bastard', 'whore', 'slut', 'niger', 'niga', 'fagot', 'retard', 'porn', 'dildo'];
  v_short text[] := array['amk', 'aq', 'sik', 'pust', 'ibne', 'salak', 'aptal', 'dick', 'cock', 'tits', 'cum', 'fag', 'rape', 'sexy', 'ass', 'nazi', 'penis', 'vagina'];
  v_tok text;
  v_letters text := '';
begin
  for v_tok in select regexp_replace(t, '(.)\1+', '\1', 'g') from regexp_split_to_table(public.live_nick_fold(coalesce(p, '')), '[^a-z]+') t loop
    if v_tok = '' then continue; end if;
    if v_tok = any (v_short) or exists (select 1 from unnest(v_long) w where position(w in v_tok) > 0) then return true; end if;
    -- "f u c k": single letters in a row are read together.
    if char_length(v_tok) = 1 then
      v_letters := v_letters || v_tok;
      if exists (select 1 from unnest(v_long || v_short) w where position(w in regexp_replace(v_letters, '(.)\1+', '\1', 'g')) > 0) then return true; end if;
    else
      v_letters := '';
    end if;
  end loop;
  return false;
end $$;

-- The checks every write shares: signed in, not muted. Banned accounts never get here.
create or replace function public.chat_writer()
returns uuid language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if exists (select 1 from public.chat_timeouts t where t.user_id = uid and t.until > now()) then
    raise exception 'muted' using errcode = 'P0001';
  end if;
  return uid;
end $$;
revoke all on function public.chat_writer() from public, anon;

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
  m uuid;
begin
  if p_channel not in ('general', 'english-practice') then raise exception 'bad channel' using errcode = 'P0001'; end if;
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
  -- Tell the people this message is for, unless they blocked the writer.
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
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select u.id, v_id, 'mention', coalesce(v_name, 'Member') from auth.users u
    where u.id = m and not exists (select 1 from public.chat_blocks b where b.blocker_id = m and b.blocked_id = uid);
  end loop;
  return v_id;
end $$;

create or replace function public.chat_edit(p_id bigint, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v_body text := btrim(coalesce(p_body, ''));
begin
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then raise exception 'length' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) then raise exception 'kind words' using errcode = 'P0001'; end if;
  update public.chat_messages set body = v_body, edited_at = now() where id = p_id and author_id = uid;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end $$;

-- Your own message, or any message for the developer. Thread replies go with it.
create or replace function public.chat_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  delete from public.chat_messages where id = p_id and (author_id = uid or public.is_developer());
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end $$;

create or replace function public.chat_react(p_id bigint, p_emoji text)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer();
begin
  if not exists (select 1 from public.chat_messages where id = p_id) then raise exception 'no message' using errcode = 'P0001'; end if;
  delete from public.chat_reactions where message_id = p_id and user_id = uid and emoji = p_emoji;
  if found then return false; end if;
  if (select count(*) from public.chat_reactions where user_id = uid and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  insert into public.chat_reactions (message_id, user_id, emoji) values (p_id, uid, p_emoji);
  return true;
end $$;

create or replace function public.chat_report(p_id bigint, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v public.chat_messages;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  select * into v from public.chat_messages where id = p_id;
  if v.id is null then raise exception 'no message' using errcode = 'P0001'; end if;
  if (select count(*) from public.chat_reports where reporter_id = uid and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  insert into public.chat_reports (message_id, message_body, channel, reported_user, reported_name, reporter_id, reason)
  values (v.id, v.body, v.channel, v.author_id, v.author_name, uid, left(coalesce(nullif(btrim(p_reason), ''), 'Other'), 300))
  on conflict (message_id, reporter_id) do nothing;
end $$;

create or replace function public.chat_block(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_on then
    if p_user = uid then raise exception 'not you' using errcode = 'P0001'; end if;
    insert into public.chat_blocks (blocker_id, blocked_id) values (uid, p_user) on conflict do nothing;
  else
    delete from public.chat_blocks where blocker_id = uid and blocked_id = p_user;
  end if;
end $$;

create or replace function public.chat_read_notifications()
returns void language sql security definer set search_path = public as $$
  update public.chat_notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;

-- Developer tools. Mutes go in the same history as bans.
alter table public.admin_actions drop constraint if exists admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action = any (array['delete', 'ban', 'unban', 'email_ban', 'email_unban', 'mute', 'unmute']));

create or replace function public.chat_pin(p_id bigint, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.chat_messages set pinned = p_on where id = p_id;
end $$;

create or replace function public.chat_timeout(p_user uuid, p_minutes integer, p_reason text default null)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from auth.users u join public.developers d on d.email = lower(coalesce(u.email, '')) where u.id = p_user) then
    raise exception 'developer' using errcode = '42501';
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

create or replace function public.chat_close_report(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.chat_reports set status = 'closed', closed_at = now() where id = p_id;
end $$;

revoke all on function public.chat_post(text, text, bigint, bigint, uuid[]), public.chat_edit(bigint, text), public.chat_delete(bigint),
  public.chat_react(bigint, text), public.chat_report(bigint, text), public.chat_block(uuid, boolean), public.chat_read_notifications(),
  public.chat_pin(bigint, boolean), public.chat_timeout(uuid, integer, text), public.chat_close_report(bigint) from public, anon;
grant execute on function public.chat_post(text, text, bigint, bigint, uuid[]), public.chat_edit(bigint, text), public.chat_delete(bigint),
  public.chat_react(bigint, text), public.chat_report(bigint, text), public.chat_block(uuid, boolean), public.chat_read_notifications(),
  public.chat_pin(bigint, boolean), public.chat_timeout(uuid, integer, text), public.chat_close_report(bigint) to authenticated;

-- Live updates for open pages (each reader still only gets what their policies allow).
do $$ begin
  begin alter publication supabase_realtime add table public.chat_messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.chat_reactions; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.chat_notifications; exception when duplicate_object then null; end;
end $$;
