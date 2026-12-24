-- A member can report another member from their profile card (a bad name, picture or behaviour).
-- It stands with the other reports. Several open reports from one person about one member stay one.
create or replace function public.dock_report_member(p_user uuid, p_reason text)
returns void language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := auth.uid();
  v_reason text := left(coalesce(nullif(btrim(p_reason), ''), 'Something else'), 300);
  v_name text;
  v_number text;
begin
  if uid is null or not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_user = uid then raise exception 'not you' using errcode = 'P0001'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'no member' using errcode = 'P0001'; end if;
  -- One at a time for one person, so two presses at once are one report.
  perform pg_advisory_xact_lock(hashtextextended('dock_report_member:' || uid::text, 0));
  update public.chat_reports set reason = v_reason where reporter_id = uid and reported_user = p_user and channel = 'profile' and status = 'open';
  if found then return; end if;
  if (select count(*) from public.chat_reports where reporter_id = uid and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  select i.name into v_name from public.chat_identity(p_user) i;
  select '#' || lpad(n.number::text, greatest(4, length(n.number::text)), '0') into v_number from public.dock_numbers n where n.user_id = p_user;
  insert into public.chat_reports (message_body, channel, reported_user, reported_name, reporter_id, reason)
  values (btrim('Profile card ' || coalesce(v_number, '')), 'profile', p_user, coalesce(v_name, 'Member'), uid, v_reason);
end $$;
revoke all on function public.dock_report_member(uuid, text) from public, anon, authenticated;
grant execute on function public.dock_report_member(uuid, text) to authenticated;
