-- @all is only for the developer and moderators: from anyone else the message is refused, not just quiet.
-- It tells everyone only as a new message in the channel; a reply or a message in a thread with @all in it tells nobody twice.
-- A mute shows on the muted member's page at once.

create or replace function public.chat_has_all(p_text text) returns boolean
language sql immutable set search_path to 'public' as $$
  select coalesce(p_text, '') ~* '(^|[^[:alnum:]_])@all([^[:alnum:]_]|$)';
$$;
revoke all on function public.chat_has_all(text) from public, anon, authenticated;

create or replace function public.chat_guard_all() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  -- The bots have no account. A correction may keep the @all that was in the sentence.
  if new.author_id is null or not public.chat_has_all(new.body) then return new; end if;
  if tg_op = 'UPDATE' and new.body is not distinct from old.body then return new; end if;
  if new.embed ->> 'kind' = 'correction' and public.chat_has_all(new.embed ->> 'from') then return new; end if;
  if not public.chat_can_moderate() then raise exception 'all not allowed' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function public.chat_guard_all() from public, anon, authenticated;

drop trigger if exists chat_guard_all on public.chat_messages;
create trigger chat_guard_all before insert or update of body on public.chat_messages
  for each row execute function public.chat_guard_all();

do $$
declare
  f text := pg_get_functiondef('public.chat_post(text,text,bigint,bigint,uuid[])'::regprocedure);
  a text := $a$'(^|[^[:alnum:]_])@all([^[:alnum:]_]|$)' and public.chat_can_moderate();$a$;
  b text := $b$and created_at > now() - interval '10 minutes' and body ~* '(^|[^[:alnum:]_])@all([^[:alnum:]_]|$)'$b$;
begin
  if position('and p_reply_to is null and p_thread_root is null;' in f) > 0 then return; end if;
  if position(a in f) = 0 or position(b in f) = 0 then raise exception 'chat_post looks different'; end if;
  f := replace(f, a, replace(a, 'public.chat_can_moderate();', 'public.chat_can_moderate() and p_reply_to is null and p_thread_root is null;'));
  f := replace(f, b, b || ' and reply_to is null and thread_root is null');
  execute f;
end $$;

-- Unmuting ends the time instead of deleting the row: a deleted row is announced to every page, a changed one only to its owner.
do $$
declare
  f text := pg_get_functiondef('public.chat_timeout(uuid,integer,text)'::regprocedure);
  a text := 'delete from public.chat_timeouts where user_id = p_user;';
begin
  if position(a in f) = 0 then
    if position('update public.chat_timeouts set until = now()' in f) > 0 then return; end if;
    raise exception 'chat_timeout looks different';
  end if;
  execute replace(f, a, 'update public.chat_timeouts set until = now() where user_id = p_user and until > now();');
end $$;

do $$ begin
  alter publication supabase_realtime add table public.chat_timeouts;
exception when duplicate_object then null; end $$;
