-- Developer-only delete for announcements. Only addition: one function.
create or replace function public.delete_announcement(p_id bigint)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  gone bigint;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.announcements where id = p_id returning id into gone;
  return gone;
end;
$$;

revoke all on function public.delete_announcement(bigint) from public, anon;
grant execute on function public.delete_announcement(bigint) to authenticated;
