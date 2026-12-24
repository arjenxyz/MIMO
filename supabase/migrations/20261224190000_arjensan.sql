-- ARJENSAN is the guard of The Dock now, and it is strict.
-- Rude words and adverts: no warning. Spam (the same message, floods, links, names): one warning.
-- After that, in 24 hours: 10 minutes, an hour, a day, then 3 days without writing.
-- Moderators and the developer are never muted, and the text of a stopped message is still never kept.
create or replace function public.bot_strike(p_user uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  v_n int;
  v_spam int;
  v_min int;
  v_until timestamptz;
  v_safe boolean := public.chat_can_moderate()
    or exists (select 1 from auth.users u join public.developers d on d.email = lower(coalesce(u.email, '')) where u.id = p_user)
    or not coalesce((select mute_on from public.bot_rules), true);
begin
  perform pg_advisory_xact_lock(hashtext('bot_strike'), hashtext(p_user::text));
  delete from public.bot_strikes where at < now() - interval '24 hours';
  insert into public.bot_strikes (user_id, reason) values (p_user, p_reason);
  select count(*) filter (where reason in ('words', 'advert')), count(*) filter (where reason not in ('words', 'advert')) into v_n, v_spam
  from public.bot_strikes where user_id = p_user;
  -- The first spam is only a warning: sending something twice by mistake happens.
  v_n := v_n + greatest(v_spam - 1, 0);
  if not v_safe and (p_reason in ('words', 'advert') or v_spam > 1) then
    v_min := case when v_n >= 4 then 4320 when v_n = 3 then 1440 when v_n = 2 then 60 else 10 end;
    v_until := now() + make_interval(mins => v_min);
    insert into public.chat_timeouts (user_id, until, reason) values (p_user, v_until, 'ARJENSAN: ' || p_reason)
    on conflict (user_id) do update set until = greatest(chat_timeouts.until, excluded.until), reason = excluded.reason, created_at = now();
    insert into public.admin_actions (action, target_id, target_name, target_pattern, done_by_email)
    select 'mute', p_user, i.name, v_min || ' minutes, ' || p_reason, 'arjensan' from public.chat_identity(p_user) i;
  end if;
  return jsonb_build_object('blocked', p_reason, 'count', v_n, 'warns', not v_safe, 'until', v_until);
end $$;
revoke all on function public.bot_strike(uuid, text) from public, anon, authenticated;
