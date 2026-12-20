-- Members can mute a channel: no unread marks and no notifications from it.
-- Developers and moderators can write @all to let everyone who reads a channel know.
create table if not exists public.chat_channel_mutes (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  channel text not null check (channel ~ '^[a-z0-9-]{2,30}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, channel)
);
alter table public.chat_channel_mutes enable row level security;
drop policy if exists "own mutes read" on public.chat_channel_mutes;
create policy "own mutes read" on public.chat_channel_mutes for select to authenticated using (user_id = auth.uid());
drop policy if exists "own mutes add" on public.chat_channel_mutes;
create policy "own mutes add" on public.chat_channel_mutes for insert to authenticated
  with check (user_id = auth.uid() and (select count(*) from public.chat_channel_mutes m where m.user_id = auth.uid()) < 50);
drop policy if exists "own mutes remove" on public.chat_channel_mutes;
create policy "own mutes remove" on public.chat_channel_mutes for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.chat_channel_mutes to authenticated;

create or replace function public.chat_muted(p_user uuid, p_channel text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chat_channel_mutes where user_id = p_user and channel = p_channel)
$$;
revoke all on function public.chat_muted(uuid, text) from public, anon, authenticated;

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
  v_all boolean;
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
  -- @all only counts from the developer or a moderator, at most once in 10 minutes per channel.
  v_all := v_body ~* '(^|[^[:alnum:]_])@all([^[:alnum:]_]|$)' and public.chat_can_moderate();
  if v_all and exists (select 1 from public.chat_messages where author_id = uid and channel = p_channel
                       and created_at > now() - interval '10 minutes' and body ~* '(^|[^[:alnum:]_])@all([^[:alnum:]_]|$)') then
    raise exception 'all too soon' using errcode = 'P0001';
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
  if v_reply.id is not null and v_reply.author_id <> uid and not public.chat_muted(v_reply.author_id, p_channel) then
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select v_reply.author_id, v_id, 'reply', coalesce(v_name, 'Member')
    where not exists (select 1 from public.chat_blocks b where b.blocker_id = v_reply.author_id and b.blocked_id = uid);
  end if;
  if v_root.id is not null and v_root.author_id <> uid and v_root.author_id is distinct from v_reply.author_id and not public.chat_muted(v_root.author_id, p_channel) then
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select v_root.author_id, v_id, 'reply', coalesce(v_name, 'Member')
    where not exists (select 1 from public.chat_blocks b where b.blocker_id = v_root.author_id and b.blocked_id = uid);
  end if;
  if v_all then
    -- Everyone who can read the channel, except the writer, people already told above, people who muted it or blocked the writer.
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select u.id, v_id, 'mention', coalesce(v_name, 'Member') from auth.users u
    where u.id <> uid
      and u.id is distinct from v_reply.author_id
      and u.id is distinct from v_root.author_id
      and not public.chat_muted(u.id, p_channel)
      and not exists (select 1 from public.chat_blocks b where b.blocker_id = u.id and b.blocked_id = uid)
      and (c.read_role is null or exists (select 1 from public.chat_member_roles r where r.user_id = u.id and r.role_id = c.read_role)
           or exists (select 1 from public.developers d where d.email = lower(coalesce(u.email, ''))));
  else
    foreach m in array (select array(select distinct x from unnest(coalesce(p_mentions, '{}')) x limit 5)) loop
      if m = uid or m = v_reply.author_id or m = v_root.author_id or public.chat_muted(m, p_channel) then continue; end if;
      -- Only people who can read the channel hear about it.
      insert into public.chat_notifications (user_id, message_id, kind, actor_name)
      select u.id, v_id, 'mention', coalesce(v_name, 'Member') from auth.users u
      where u.id = m
        and not exists (select 1 from public.chat_blocks b where b.blocker_id = m and b.blocked_id = uid)
        and (c.read_role is null or exists (select 1 from public.chat_member_roles r where r.user_id = m and r.role_id = c.read_role)
             or exists (select 1 from public.developers d where d.email = lower(coalesce(u.email, ''))));
    end loop;
  end if;
  return v_id;
end $$;
