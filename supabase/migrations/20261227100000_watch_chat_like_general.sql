-- The chat of a watch room can do what #general can: answer a message, react to it, and edit your own.
alter table public.watch_messages
  add column if not exists reply_to bigint references public.watch_messages(id) on delete set null,
  add column if not exists edited_at timestamptz;
create index if not exists watch_messages_reply_idx on public.watch_messages (reply_to) where reply_to is not null;
-- As long as in the channels.
alter table public.watch_messages drop constraint if exists watch_messages_body_check;
alter table public.watch_messages add constraint watch_messages_body_check check (char_length(body) between 1 and 2000);

-- A number as key: live "deleted" notes carry only the key, and must not say who was in a room.
create table if not exists public.watch_reactions (
  id bigint generated always as identity primary key,
  room_id text not null references public.watch_room(id) on delete cascade,
  message_id bigint not null references public.watch_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji)
);
create index if not exists watch_reactions_room_idx on public.watch_reactions (room_id);
create index if not exists watch_reactions_user_idx on public.watch_reactions (user_id, created_at);
-- The same emoji as in the channels.
do $$ declare v text; begin
  select pg_get_constraintdef(oid) into v from pg_constraint where conrelid = 'public.chat_reactions'::regclass and conname = 'chat_reactions_emoji_check';
  if v is not null and not exists (select 1 from pg_constraint where conrelid = 'public.watch_reactions'::regclass and conname = 'watch_reactions_emoji_check') then
    execute 'alter table public.watch_reactions add constraint watch_reactions_emoji_check ' || v;
  end if;
end $$;
alter table public.watch_reactions enable row level security;
drop policy if exists "reactions in the room" on public.watch_reactions;
create policy "reactions in the room" on public.watch_reactions for select to authenticated using (public.watch_in(room_id));
revoke all on public.watch_reactions from anon, authenticated;
grant select on public.watch_reactions to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.watch_reactions;
exception when duplicate_object then null; end $$;

-- An edited message is checked for spam like a new one.
drop trigger if exists bot_watch on public.watch_messages;
create trigger bot_watch before insert or update of body on public.watch_messages for each row execute function public.bot_watch();

-- The answer is a third, optional value: open pages of before go on as they are.
drop function if exists public.watch_say(text, text);
create or replace function public.watch_say(p_room text, p_body text, p_reply bigint default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v_body text := btrim(coalesce(p_body, '')); v_name text; v_id bigint;
begin
  if p_room is null or p_room = 'main' or not public.watch_in(p_room) then raise exception 'no room' using errcode = 'P0001'; end if;
  if char_length(v_body) not between 1 and 2000 then raise exception 'length' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if p_reply is not null and not exists (select 1 from public.watch_messages where id = p_reply and room_id = p_room) then raise exception 'no message' using errcode = 'P0001'; end if;
  if (select count(*) from public.watch_messages where room_id = p_room and author_id = uid and created_at > now() - interval '20 seconds') >= 8 then raise exception 'slow down' using errcode = 'P0001'; end if;
  select i.name into v_name from public.chat_identity(uid) i;
  insert into public.watch_messages (room_id, author_id, author_name, body, reply_to) values (p_room, uid, coalesce(v_name, 'Member'), v_body, p_reply) returning id into v_id;
  return v_id;
end $$;

create or replace function public.watch_edit(p_id bigint, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v_body text := btrim(coalesce(p_body, ''));
begin
  if char_length(v_body) not between 1 and 2000 then raise exception 'length' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) then raise exception 'kind words' using errcode = 'P0001'; end if;
  update public.watch_messages set body = v_body, edited_at = now() where id = p_id and author_id = uid and public.watch_in(room_id);
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end $$;

create or replace function public.watch_react(p_id bigint, p_emoji text)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v_room text;
begin
  select room_id into v_room from public.watch_messages where id = p_id;
  if v_room is null or not public.watch_in(v_room) then raise exception 'no message' using errcode = 'P0001'; end if;
  delete from public.watch_reactions where message_id = p_id and user_id = uid and emoji = p_emoji;
  if found then return false; end if;
  if (select count(*) from public.watch_reactions where user_id = uid and created_at > now() - interval '1 minute') >= 30 then raise exception 'slow down' using errcode = 'P0001'; end if;
  if (select count(distinct emoji) from public.watch_reactions where message_id = p_id and emoji <> p_emoji) >= 20 then raise exception 'too many emoji' using errcode = 'P0001'; end if;
  insert into public.watch_reactions (room_id, message_id, user_id, emoji) values (v_room, p_id, uid, p_emoji) on conflict do nothing;
  return true;
end $$;

revoke all on function public.watch_say(text, text, bigint), public.watch_edit(bigint, text), public.watch_react(bigint, text) from public, anon, authenticated;
grant execute on function public.watch_say(text, text, bigint), public.watch_edit(bigint, text), public.watch_react(bigint, text) to authenticated;
