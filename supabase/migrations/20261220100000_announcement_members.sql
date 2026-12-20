-- The member list on the news page: every account, as a chat app shows it.
-- Only addition: one read function. It returns a display name, a picture, the join date and
-- whether the account is the developer's. Never an email or anything else from the account.
create or replace function public.announcement_members()
returns table (id uuid, name text, avatar text, joined timestamptz, developer boolean)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    u.id,
    left(coalesce(
      nullif(btrim(l.display_name), ''),
      nullif(split_part(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')), ' ', 1), ''),
      'Member'
    ), 40) as name,
    case
      when coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture', '') like 'https://%'
      then coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
    end as avatar,
    u.created_at as joined,
    exists (select 1 from public.developers d where d.email = lower(coalesce(u.email, ''))) as developer
  from auth.users u
  left join public.learners l on l.id = u.id
  where u.deleted_at is null
    and not coalesce(u.is_anonymous, false)
  order by u.created_at
  limit 1000;
$$;

revoke all on function public.announcement_members() from public;
grant execute on function public.announcement_members() to anon, authenticated;
