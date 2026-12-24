-- The Dock gets categories like a chat app: channels stand under a heading the developer names, moves and removes.
-- Channels can be deleted for good, made read-only, and given slow mode.

create table if not exists public.chat_categories (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 30),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.chat_categories enable row level security;
drop policy if exists "everyone reads categories" on public.chat_categories;
create policy "everyone reads categories" on public.chat_categories for select using (true);
revoke all on public.chat_categories from anon, authenticated;
grant select on public.chat_categories to anon, authenticated;

do $$
declare v bigint;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'chat_channels' and column_name = 'category_id') then
    alter table public.chat_channels
      add column category_id bigint references public.chat_categories(id) on delete set null,
      add column slow integer not null default 0 check (slow between 0 and 21600),
      add column read_only boolean not null default false;
    -- The heading the page had until now.
    insert into public.chat_categories (name, position) values ('Community', 1) returning id into v;
    update public.chat_channels set category_id = v where id <> 'watch-together';
  end if;
end $$;

-- One change to a channel, or a new one. Only the keys in p are changed.
create or replace function public.channel_edit(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_id text := lower(btrim(coalesce(p ->> 'id', '')));
  v_new boolean := coalesce((p ->> 'new')::boolean, false);
  c public.chat_channels;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if v_id in ('announcements', 'updates', 'word-of-the-day', 'support', 'system-logs', 'reports', 'suggestions', 'audit-log', 'tickets', 'dm', 'direct-messages', 'lofi-lounge', 'make-a-room') then
    raise exception 'reserved' using errcode = 'P0001';
  end if;
  if public.chat_text_bad(p ->> 'name') or public.chat_text_bad(p ->> 'topic') then raise exception 'kind words' using errcode = 'P0001'; end if;
  select * into c from public.chat_channels where id = v_id for update;
  if v_new then
    if c.id is not null then raise exception 'channel exists' using errcode = 'P0001'; end if;
    if (select count(*) from public.chat_channels) >= 60 then raise exception 'too many channels' using errcode = 'P0001'; end if;
    insert into public.chat_channels (id, name, topic, position, category_id, read_role, write_role, slow, read_only)
    values (v_id, btrim(coalesce(p ->> 'name', v_id)), btrim(coalesce(p ->> 'topic', '')),
      (select coalesce(max(position), 0) + 1 from public.chat_channels), (p ->> 'category_id')::bigint, (p ->> 'read_role')::bigint, (p ->> 'write_role')::bigint,
      coalesce((p ->> 'slow')::integer, 0), coalesce((p ->> 'read_only')::boolean, false));
  else
    if c.id is null then raise exception 'no channel' using errcode = 'P0001'; end if;
    update public.chat_channels set
      name = case when p ? 'name' then btrim(p ->> 'name') else name end,
      topic = case when p ? 'topic' then btrim(coalesce(p ->> 'topic', '')) else topic end,
      category_id = case when p ? 'category_id' then (p ->> 'category_id')::bigint else category_id end,
      read_role = case when p ? 'read_role' then (p ->> 'read_role')::bigint else read_role end,
      write_role = case when p ? 'write_role' then (p ->> 'write_role')::bigint else write_role end,
      slow = case when p ? 'slow' then coalesce((p ->> 'slow')::integer, 0) else slow end,
      read_only = case when p ? 'read_only' then coalesce((p ->> 'read_only')::boolean, false) else read_only end,
      archived = case when p ? 'archived' then coalesce((p ->> 'archived')::boolean, false) else archived end
    where id = v_id;
  end if;
  perform public.log_admin(case when v_new then 'channel_new' else 'channel' end, null, '#' || v_id);
  return v_id;
end $$;

-- Gone for good, with its messages, threads, reactions and votes. Reports keep the text they were about.
create or replace function public.channel_delete(p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  -- The welcome message and the bot need #general; the watch rooms need theirs.
  if p_id in ('general', 'watch-together') then raise exception 'keep channel' using errcode = 'P0001'; end if;
  select name into v_name from public.chat_channels where id = p_id for update;
  if v_name is null then raise exception 'no channel' using errcode = 'P0001'; end if;
  delete from public.chat_messages where channel = p_id;
  delete from public.chat_channel_mutes where channel = p_id;
  delete from public.chat_channels where id = p_id;
  perform public.log_admin('channel_delete', null, '#' || v_name);
end $$;

create or replace function public.category_save(p_id bigint, p_name text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v bigint; v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(v_name) not between 1 and 30 then raise exception 'category name' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_name) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if p_id is null then
    if (select count(*) from public.chat_categories) >= 20 then raise exception 'too many channels' using errcode = 'P0001'; end if;
    insert into public.chat_categories (name, position) values (v_name, (select coalesce(max(position), 0) + 1 from public.chat_categories)) returning id into v;
  else
    update public.chat_categories set name = v_name where id = p_id returning id into v;
    if v is null then raise exception 'no channel' using errcode = 'P0001'; end if;
  end if;
  perform public.log_admin('category', null, v_name);
  return v;
end $$;

-- The channels stay: they stand at the top of the list, without a heading.
create or replace function public.category_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.chat_categories where id = p_id returning name into v_name;
  if v_name is null then raise exception 'no channel' using errcode = 'P0001'; end if;
  perform public.log_admin('category_delete', null, v_name);
end $$;

-- The whole order at once: {"categories": [2, 1], "channels": [{"id": "general", "category": 1}]}.
create or replace function public.dock_layout_save(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.chat_categories c set position = x.i
  from jsonb_array_elements_text(coalesce(p -> 'categories', '[]')) with ordinality x(id, i)
  where c.id = x.id::bigint and c.position <> x.i;
  update public.chat_channels c set position = x.i, category_id = (x.v ->> 'category')::bigint
  from jsonb_array_elements(coalesce(p -> 'channels', '[]')) with ordinality x(v, i)
  where c.id = x.v ->> 'id' and (c.position, c.category_id) is distinct from (x.i::integer, (x.v ->> 'category')::bigint);
end $$;

-- Read-only channels and slow mode, for messages, threads, polls and corrections. The bot has no writer.
create or replace function public.chat_channel_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare c public.chat_channels; v_wait integer;
begin
  if new.author_id is null then return new; end if;
  select * into c from public.chat_channels where id = new.channel;
  if c.read_only and not public.is_developer() then raise exception 'bad channel' using errcode = 'P0001'; end if;
  if c.slow > 0 and not public.chat_can_moderate() then
    select ceil(c.slow - extract(epoch from now() - max(m.created_at)))::integer into v_wait
    from public.chat_messages m where m.author_id = new.author_id and m.channel = new.channel and m.created_at > now() - make_interval(secs => c.slow);
    if v_wait > 0 then raise exception 'slow mode %', v_wait using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
drop trigger if exists chat_channel_rules on public.chat_messages;
create trigger chat_channel_rules before insert on public.chat_messages for each row execute function public.chat_channel_rules();

revoke all on function public.channel_edit(jsonb), public.channel_delete(text), public.category_save(bigint, text), public.category_delete(bigint),
  public.dock_layout_save(jsonb), public.chat_channel_rules() from public, anon, authenticated;
grant execute on function public.channel_edit(jsonb), public.channel_delete(text), public.category_save(bigint, text), public.category_delete(bigint),
  public.dock_layout_save(jsonb) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.chat_categories;
exception when duplicate_object or undefined_object then null; end $$;

-- The history knows the new actions.
alter table public.admin_actions drop constraint if exists admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check check (action in ('delete', 'ban', 'unban', 'email_ban', 'email_unban', 'mute', 'unmute', 'pin', 'unpin', 'delete_message', 'close_report', 'ticket_close',
  'channel', 'channel_new', 'channel_delete', 'category', 'category_delete', 'role', 'role_give', 'role_take', 'settings', 'delete_dm', 'watch_close'));
