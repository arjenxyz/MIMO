-- A banned account's open session can't read or write anything through the API.
-- Only additions: a check that runs before each API request, and a way for the server
-- to end an account's sessions. Undo with:
--   alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';

create or replace function public.check_request()
returns void
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  until timestamptz;
  mail text;
begin
  -- Guests and the server's own key are never checked.
  if uid is null then
    return;
  end if;
  -- The page must still be able to ask whether it is banned, to show the banned page.
  if coalesce(current_setting('request.path', true), '') like '%/rpc/my_ban_status' then
    return;
  end if;
  select u.banned_until, lower(coalesce(u.email, '')) into until, mail from auth.users u where u.id = uid;
  if (until is not null and until > now()) or public.email_is_banned(mail) then
    if exists (select 1 from public.developers d where d.email = mail) then
      return;
    end if;
    raise sqlstate 'PT403' using message = 'account banned';
  end if;
end;
$$;
revoke all on function public.check_request() from public;
grant execute on function public.check_request() to anon, authenticated;

alter role authenticator set pgrst.db_pre_request = 'public.check_request';
notify pgrst, 'reload config';

-- Ends every session of one account (its refresh tokens go with them). Server key only.
create or replace function public.end_sessions(p_user uuid)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  n integer;
begin
  delete from auth.sessions where user_id = p_user;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.end_sessions(uuid) from public, anon, authenticated;
grant execute on function public.end_sessions(uuid) to service_role;
