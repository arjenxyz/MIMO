-- The names, pictures and online signs of members are for members. A visitor gets only numbers, and the developer's row.
create or replace function public.announcement_members()
returns table (id uuid, name text, avatar text, joined timestamptz, developer boolean)
language sql stable security definer set search_path = public, auth as $$
  select m.* from (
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
      and (u.banned_until is null or u.banned_until <= now())
      and not public.email_is_banned(u.email)
    order by u.created_at
    limit 1000) m
  where auth.uid() is not null or m.developer;
$$;

create or replace function public.member_count()
returns integer language sql stable security definer set search_path = public, auth as $$
  select count(*)::int from auth.users u
  where u.deleted_at is null
    and not coalesce(u.is_anonymous, false)
    and (u.banned_until is null or u.banned_until <= now())
    and not public.email_is_banned(u.email);
$$;
revoke all on function public.member_count() from public;
grant execute on function public.member_count() to anon, authenticated;

-- "Who is here", with names, goes over private live channels that only signed-in members may join.
drop policy if exists "members see who is here" on realtime.messages;
create policy "members see who is here" on realtime.messages for select to authenticated
  using (realtime.topic() like 'members:%' and extension = 'presence');
drop policy if exists "members say they are here" on realtime.messages;
create policy "members say they are here" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'members:%' and extension = 'presence');
