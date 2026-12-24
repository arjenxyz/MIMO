-- Every account has its own ID in The Dock: dock-1, dock-2, … in the order they signed up. It never changes, and the
-- number of a deleted account is not given to somebody else.
create sequence if not exists public.dock_number_seq;
create table if not exists public.dock_numbers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  number bigint not null unique default nextval('public.dock_number_seq')
);
alter table public.dock_numbers enable row level security;
revoke all on public.dock_numbers from public, anon, authenticated;
revoke all on sequence public.dock_number_seq from public, anon, authenticated;

insert into public.dock_numbers (user_id)
select u.id from (select id from auth.users where not coalesce(is_anonymous, false) order by created_at, id) u
where not exists (select 1 from public.dock_numbers n where n.user_id = u.id);

create or replace function public.dock_number_new() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(new.is_anonymous, false) then
    insert into public.dock_numbers (user_id) values (new.id) on conflict (user_id) do nothing;
  end if;
  return null;
exception when others then
  -- A problem with the number never stops a sign-up.
  return null;
end $$;
revoke all on function public.dock_number_new() from public, anon, authenticated;
drop trigger if exists dock_number_new on auth.users;
create trigger dock_number_new after insert on auth.users for each row execute function public.dock_number_new();

-- The list of members also says the number.
drop function if exists public.announcement_members();
create function public.announcement_members()
returns table (id uuid, name text, avatar text, joined timestamptz, developer boolean, number bigint)
language sql stable security definer set search_path = public, auth as $$
  select m.id, m.name, m.avatar, m.joined, m.developer, m.number from (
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
      exists (select 1 from public.developers d where d.email = lower(coalesce(u.email, ''))) as developer,
      exists (select 1 from public.dock_accepts a where a.user_id = u.id and a.version >= public.dock_rules_version()) as inside,
      n.number
    from auth.users u
    left join public.learners l on l.id = u.id
    left join public.dock_numbers n on n.user_id = u.id
    where u.deleted_at is null
      and not coalesce(u.is_anonymous, false)
      and (u.banned_until is null or u.banned_until <= now())
      and not public.email_is_banned(u.email)
    order by u.created_at
    limit 1000) m
  where m.developer or (public.dock_in() and m.inside) or public.is_developer();
$$;
revoke all on function public.announcement_members() from public;
grant execute on function public.announcement_members() to anon, authenticated, service_role;
