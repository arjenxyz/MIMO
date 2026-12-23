-- Learning in the chat: gentle corrections with a thank-you, a daily question from the bot,
-- and a member's own word list. Only adds things; no message or word is changed.

-- The bot has no account, so its messages have no author. `embed` holds a card's data.
alter table public.chat_messages add column if not exists embed jsonb;
alter table public.chat_messages alter column author_id drop not null;
alter table public.chat_messages drop constraint if exists chat_messages_author_or_embed;
alter table public.chat_messages add constraint chat_messages_author_or_embed check (author_id is not null or embed is not null);
create index if not exists chat_messages_correction_idx on public.chat_messages ((embed ->> 'of')) where embed ->> 'kind' = 'correction';

alter table public.chat_notifications drop constraint if exists chat_notifications_kind_check;
alter table public.chat_notifications add constraint chat_notifications_kind_check
  check (kind in ('mention', 'reply', 'ticket', 'dm_request', 'dm_accepted', 'dm', 'correction', 'thanks'));

-- A correction keeps the sentence it is about, so it must go when that message goes.
create or replace function public.chat_drop_corrections()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.chat_messages where embed ->> 'kind' = 'correction' and embed ->> 'of' = old.id::text;
  return null;
end $$;
revoke all on function public.chat_drop_corrections() from public, anon, authenticated;
drop trigger if exists chat_drop_corrections on public.chat_messages;
create trigger chat_drop_corrections after delete on public.chat_messages for each row execute function public.chat_drop_corrections();

-- Suggest a better way to write someone's message. It goes in the thread under it.
create or replace function public.chat_correct(p_id bigint, p_body text, p_note text default '')
returns bigint language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.chat_writer();
  v_body text := btrim(coalesce(p_body, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v public.chat_messages;
  c public.chat_channels;
  v_name text;
  v_avatar text;
  v_id bigint;
begin
  select * into v from public.chat_messages where id = p_id;
  if v.id is null then raise exception 'no message' using errcode = 'P0001'; end if;
  select * into c from public.chat_channels where id = v.channel;
  if c.archived or not public.chat_has_role(c.read_role) or not public.chat_has_role(c.write_role) then
    raise exception 'bad channel' using errcode = 'P0001';
  end if;
  if v.author_id is null or v.author_id = uid or v.embed is not null then raise exception 'no correction' using errcode = 'P0001'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 or char_length(v_note) > 300 then raise exception 'length' using errcode = 'P0001'; end if;
  if v_body = v.body then raise exception 'same text' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) or public.chat_text_bad(v_note) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if (select count(*) from public.chat_messages where author_id = uid and created_at > now() - interval '30 seconds') >= 5
     or (select count(*) from public.chat_messages where author_id = uid and created_at > now() - interval '5 minutes') >= 25 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  select i.name, i.avatar into v_name, v_avatar from public.chat_identity(uid) i;
  insert into public.chat_messages (channel, author_id, author_name, author_avatar, body, reply_to, thread_root, embed)
  values (v.channel, uid, coalesce(v_name, 'Member'), v_avatar, v_body, v.id, coalesce(v.thread_root, v.id),
    jsonb_build_object('kind', 'correction', 'of', v.id, 'from', v.body, 'note', v_note, 'thanked', false))
  returning id into v_id;
  if not public.chat_muted(v.author_id, v.channel) then
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select v.author_id, v_id, 'correction', coalesce(v_name, 'Member')
    where not exists (select 1 from public.chat_blocks b where b.blocker_id = v.author_id and b.blocked_id = uid);
  end if;
  return v_id;
end $$;

-- The writer of the corrected message says thank you, once.
create or replace function public.chat_thank(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v public.chat_messages; v_name text;
begin
  update public.chat_messages m set embed = jsonb_set(m.embed, '{thanked}', 'true')
  where m.id = p_id and m.embed ->> 'kind' = 'correction' and m.embed ->> 'thanked' = 'false'
    and exists (select 1 from public.chat_messages o where o.id = (m.embed ->> 'of')::bigint and o.author_id = uid)
  returning * into v;
  if v.id is null then
    if exists (select 1 from public.chat_messages m join public.chat_messages o on o.id = (m.embed ->> 'of')::bigint
               where m.id = p_id and m.embed ->> 'kind' = 'correction' and o.author_id = uid) then return; end if;
    raise exception 'not yours' using errcode = '42501';
  end if;
  select i.name into v_name from public.chat_identity(uid) i;
  if v.author_id is not null and not public.chat_muted(v.author_id, v.channel) then
    insert into public.chat_notifications (user_id, message_id, kind, actor_name)
    select v.author_id, v.id, 'thanks', coalesce(v_name, 'Member')
    where not exists (select 1 from public.chat_blocks b where b.blocker_id = v.author_id and b.blocked_id = uid);
  end if;
end $$;
revoke all on function public.chat_correct(bigint, text, text), public.chat_thank(bigint) from public, anon;
grant execute on function public.chat_correct(bigint, text, text), public.chat_thank(bigint) to authenticated;

-- Deleting a bot message is written in the history too (it has no author to compare with).
create or replace function public.chat_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v public.chat_messages;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  delete from public.chat_messages where id = p_id and (author_id = uid or public.chat_can_moderate()) returning * into v;
  if v.id is null then raise exception 'not yours' using errcode = '42501'; end if;
  if v.author_id is distinct from uid then perform public.log_admin('delete_message', v.author_id, v.author_name); end if;
end $$;

-- The daily question can be turned off, like the word of the day.
create or replace function public.community_settings_save(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  v := jsonb_build_object(
    'wotd_on', coalesce((p ->> 'wotd_on')::boolean, true),
    'wotd_hour', greatest(0, least(23, coalesce((p ->> 'wotd_hour')::int, 9))),
    'question_on', coalesce((p ->> 'question_on')::boolean, true),
    'updates_on', coalesce((p ->> 'updates_on')::boolean, true),
    'welcome', left(btrim(coalesce(p ->> 'welcome', '')), 500),
    'dm_on', coalesce((p ->> 'dm_on')::boolean, true));
  if public.chat_text_bad(v ->> 'welcome') then raise exception 'kind words' using errcode = 'P0001'; end if;
  insert into public.app_flags (key, value) values ('community_settings', v)
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.log_admin('settings', null, 'community settings');
end $$;

-- Words a member saved for themselves. Only they can see the list.
create table if not exists public.saved_words (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lexeme_id text not null references public.lexemes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, lexeme_id)
);
alter table public.saved_words enable row level security;
drop policy if exists "own saved words read" on public.saved_words;
create policy "own saved words read" on public.saved_words for select to authenticated using (user_id = auth.uid());
drop policy if exists "own saved words add" on public.saved_words;
create policy "own saved words add" on public.saved_words for insert to authenticated
  with check (user_id = auth.uid() and (select count(*) from public.saved_words w where w.user_id = auth.uid()) < 500);
drop policy if exists "own saved words remove" on public.saved_words;
create policy "own saved words remove" on public.saved_words for delete to authenticated using (user_id = auth.uid());
revoke all on public.saved_words from anon, authenticated;
grant select, insert, delete on public.saved_words to authenticated;
