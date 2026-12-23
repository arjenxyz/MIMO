-- Polls in the chat, and more emoji to react with. Only adds things; no message is changed.

-- The same list as lib/emoji.ts.
alter table public.chat_reactions drop constraint if exists chat_reactions_emoji_check;
alter table public.chat_reactions add constraint chat_reactions_emoji_check check (emoji = any (array['😀', '😂', '😊', '😍', '🥰', '😎', '🤔', '😮', '🤯', '😅', '😉', '😋', '😜', '🤓', '🥳', '😴', '🥱', '😢', '😭', '😡', '😱', '😳', '🤒', '🥶', '🥵', '🤗', '🤫', '🙄', '😇', '🤖', '👻', '👍', '👎', '👏', '🙏', '👋', '🙌', '💪', '🤝', '👌', '🤞', '👀', '🧠', '❤️', '💙', '💚', '💛', '💔', '🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🦁', '🐸', '🐵', '🐔', '🐧', '🦉', '🐢', '🐟', '🦋', '🐝', '🌳', '🌹', '🌞', '🌙', '⭐', '🌈', '🔥', '⛄', '🍎', '🍌', '🍓', '🍉', '🍞', '🧀', '🥚', '🍕', '🍔', '🍦', '🍫', '🎂', '🍵', '☕', '🥛', '🎉', '🎁', '🏆', '🎯', '⚽', '🏀', '🎮', '🎵', '🎬', '📚', '📖', '📝', '💡', '⏰', '📱', '💻', '🏠', '🏫', '🚗', '🚌', '✈️', '🚀', '🌍', '💯', '✅', '❌', '❓']));

create or replace function public.chat_react(p_id bigint, p_emoji text)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer();
begin
  -- Only a message in a channel you can read.
  if not exists (select 1 from public.chat_messages m join public.chat_channels c on c.id = m.channel where m.id = p_id and public.chat_has_role(c.read_role)) then
    raise exception 'no message' using errcode = 'P0001';
  end if;
  delete from public.chat_reactions where message_id = p_id and user_id = uid and emoji = p_emoji;
  if found then return false; end if;
  if (select count(*) from public.chat_reactions where user_id = uid and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  if (select count(distinct emoji) from public.chat_reactions where message_id = p_id and emoji <> p_emoji) >= 20 then
    raise exception 'too many emoji' using errcode = 'P0001';
  end if;
  insert into public.chat_reactions (message_id, user_id, emoji) values (p_id, uid, p_emoji);
  return true;
end $$;

-- A poll is a message: the body is the question, `embed` holds the answers and when it ends.
create table if not exists public.chat_poll_votes (
  message_id bigint not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice smallint not null check (choice between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, choice)
);
alter table public.chat_poll_votes enable row level security;
-- Who can read the message can read its votes (the message has its own rule).
drop policy if exists "members read votes" on public.chat_poll_votes;
create policy "members read votes" on public.chat_poll_votes for select to authenticated
  using (exists (select 1 from public.chat_messages m where m.id = chat_poll_votes.message_id));
revoke all on public.chat_poll_votes from anon, authenticated;
grant select on public.chat_poll_votes to authenticated;
do $$ begin
  begin alter publication supabase_realtime add table public.chat_poll_votes; exception when duplicate_object then null; end;
end $$;

create or replace function public.chat_poll(p_channel text, p_question text, p_options text[], p_multi boolean default false, p_hours int default 24)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.chat_writer();
  v_q text := btrim(coalesce(p_question, ''));
  v_opts text[];
  c public.chat_channels;
  v_name text;
  v_avatar text;
  v_id bigint;
begin
  select * into c from public.chat_channels where id = p_channel;
  if c.id is null or c.archived or not public.chat_has_role(c.read_role) or not public.chat_has_role(c.write_role) then
    raise exception 'bad channel' using errcode = 'P0001';
  end if;
  if char_length(v_q) < 1 or char_length(v_q) > 300 then raise exception 'length' using errcode = 'P0001'; end if;
  select array_agg(btrim(coalesce(o, '')) order by i) into v_opts from unnest(p_options) with ordinality t(o, i);
  if v_opts is null or cardinality(v_opts) not between 2 and 6
     or exists (select 1 from unnest(v_opts) o where char_length(o) not between 1 and 80)
     or (select count(distinct lower(o)) from unnest(v_opts) o) < cardinality(v_opts) then
    raise exception 'poll options' using errcode = 'P0001';
  end if;
  if public.chat_text_bad(v_q) or exists (select 1 from unnest(v_opts) o where public.chat_text_bad(o)) then raise exception 'kind words' using errcode = 'P0001'; end if;
  if (select count(*) from public.chat_messages where author_id = uid and created_at > now() - interval '30 seconds') >= 5
     or (select count(*) from public.chat_messages where author_id = uid and created_at > now() - interval '5 minutes') >= 25
     or (select count(*) from public.chat_messages where author_id = uid and created_at > now() - interval '10 minutes' and embed ->> 'kind' = 'poll') >= 3 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  select i.name, i.avatar into v_name, v_avatar from public.chat_identity(uid) i;
  insert into public.chat_messages (channel, author_id, author_name, author_avatar, body, embed)
  values (p_channel, uid, coalesce(v_name, 'Member'), v_avatar, v_q,
    jsonb_build_object('kind', 'poll', 'options', to_jsonb(v_opts), 'multi', coalesce(p_multi, false),
      'closes_at', now() + make_interval(hours => greatest(1, least(168, coalesce(p_hours, 24))))))
  returning id into v_id;
  return v_id;
end $$;

-- Pick an answer, or take it back. With one answer allowed, a new pick replaces the old one.
create or replace function public.chat_vote(p_id bigint, p_choice int)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v jsonb;
begin
  -- Two quick taps are counted one after the other.
  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':' || p_id::text, 0));
  select m.embed into v from public.chat_messages m join public.chat_channels c on c.id = m.channel
  where m.id = p_id and m.embed ->> 'kind' = 'poll' and public.chat_has_role(c.read_role);
  if v is null then raise exception 'no message' using errcode = 'P0001'; end if;
  if (v ->> 'closes_at')::timestamptz <= now() then raise exception 'poll over' using errcode = 'P0001'; end if;
  if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(v -> 'options') then raise exception 'poll options' using errcode = 'P0001'; end if;
  delete from public.chat_poll_votes where message_id = p_id and user_id = uid and choice = p_choice;
  if found then return; end if;
  if not (v ->> 'multi')::boolean then delete from public.chat_poll_votes where message_id = p_id and user_id = uid; end if;
  insert into public.chat_poll_votes (message_id, user_id, choice) values (p_id, uid, p_choice);
end $$;

-- The writer or a moderator ends a poll early.
create or replace function public.chat_poll_end(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  update public.chat_messages set embed = jsonb_set(embed, '{closes_at}', to_jsonb(now()))
  where id = p_id and embed ->> 'kind' = 'poll' and (author_id = uid or public.chat_can_moderate()) and (embed ->> 'closes_at')::timestamptz > now();
  if not found and not exists (select 1 from public.chat_messages where id = p_id and embed ->> 'kind' = 'poll' and (author_id = uid or public.chat_can_moderate())) then
    raise exception 'not yours' using errcode = '42501';
  end if;
end $$;

-- A question can't change after people voted, and a correction stays what was suggested.
create or replace function public.chat_edit(p_id bigint, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.chat_writer(); v_body text := btrim(coalesce(p_body, ''));
begin
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then raise exception 'length' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_body) then raise exception 'kind words' using errcode = 'P0001'; end if;
  update public.chat_messages set body = v_body, edited_at = now() where id = p_id and author_id = uid and embed is null;
  if not found then raise exception 'not yours' using errcode = '42501'; end if;
end $$;

revoke all on function public.chat_poll(text, text, text[], boolean, int), public.chat_vote(bigint, int), public.chat_poll_end(bigint) from public, anon;
grant execute on function public.chat_poll(text, text, text[], boolean, int), public.chat_vote(bigint, int), public.chat_poll_end(bigint) to authenticated;
