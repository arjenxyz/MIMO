-- The developer's account is never muted, also when it is signed in without the developer sign-in.
-- (chat_timeout has had this rule since the start; the bot now has it too.)
do $$
declare v text := pg_get_functiondef('public.bot_strike(uuid, text)'::regprocedure);
begin
  if position('public.developers' in v) = 0 then
    v := replace(v, 'v_safe boolean := public.chat_can_moderate() or', 'v_safe boolean := public.chat_can_moderate()
    or exists (select 1 from auth.users u join public.developers d on d.email = lower(coalesce(u.email, '''')) where u.id = p_user) or');
    if position('public.developers' in v) = 0 then raise exception 'bot_strike has changed'; end if;
    execute v;
  end if;
end $$;
delete from public.chat_timeouts t using auth.users u, public.developers d
where u.id = t.user_id and d.email = lower(coalesce(u.email, '')) and t.reason like 'MIMO bot: %';
