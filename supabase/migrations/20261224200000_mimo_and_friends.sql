-- JUSTO the badger keeps the rules now (this replaces ARJENSAN). It is strict and fair:
-- the first stopped message in 24 hours is always a warning, whatever it was, and then the same steps for everyone:
-- 10 minutes, an hour, a day, 3 days.
create or replace function public.bot_strike(p_user uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  v_n int;
  v_min int;
  v_until timestamptz;
  v_safe boolean := public.chat_can_moderate()
    or exists (select 1 from auth.users u join public.developers d on d.email = lower(coalesce(u.email, '')) where u.id = p_user)
    or not coalesce((select mute_on from public.bot_rules), true);
begin
  perform pg_advisory_xact_lock(hashtext('bot_strike'), hashtext(p_user::text));
  delete from public.bot_strikes where at < now() - interval '24 hours';
  insert into public.bot_strikes (user_id, reason) values (p_user, p_reason);
  select count(*) into v_n from public.bot_strikes where user_id = p_user;
  if not v_safe and v_n > 1 then
    v_min := case when v_n >= 5 then 4320 when v_n = 4 then 1440 when v_n = 3 then 60 else 10 end;
    v_until := now() + make_interval(mins => v_min);
    insert into public.chat_timeouts (user_id, until, reason) values (p_user, v_until, 'JUSTO: ' || p_reason)
    on conflict (user_id) do update set until = greatest(chat_timeouts.until, excluded.until), reason = excluded.reason, created_at = now();
    insert into public.admin_actions (action, target_id, target_name, target_pattern, done_by_email)
    select 'mute', p_user, i.name, v_min || ' minutes, ' || p_reason, 'justo' from public.chat_identity(p_user) i;
  end if;
  return jsonb_build_object('blocked', p_reason, 'count', v_n, 'warns', not v_safe, 'until', v_until);
end $$;
revoke all on function public.bot_strike(uuid, text) from public, anon, authenticated;

-- DUKO the duck speaks in the watch rooms.
do $$
declare f regprocedure; v text;
begin
  foreach f in array array['public.watch_start(text, bigint)', 'public.watch_settings(text, text, boolean, boolean)']::regprocedure[] loop
    v := pg_get_functiondef(f);
    if position('''MIMO''' in v) > 0 then execute replace(v, '''MIMO''', '''DUKO'''); end if;
  end loop;
end $$;
