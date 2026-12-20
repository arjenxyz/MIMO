-- Developer tools for accounts: a log of what was done, a list of blocked emails, and
-- the checks that keep a blocked person out. Only additions; no existing row changes.

-- Who deleted, banned or unbanned whom, and when. Only a developer can read it; the server writes it.
create table if not exists public.admin_actions (
  id bigint generated always as identity primary key,
  action text not null check (action in ('delete', 'ban', 'unban', 'email_ban', 'email_unban')),
  target_id uuid,
  target_name text,
  target_pattern text,
  done_by_email text,
  at timestamptz not null default now()
);
alter table public.admin_actions enable row level security;
drop policy if exists "developers read admin actions" on public.admin_actions;
create policy "developers read admin actions" on public.admin_actions for select to authenticated using (public.is_developer());

-- Emails or whole domains (written as @school.edu) that can't make an account.
create table if not exists public.banned_emails (
  pattern text primary key check (pattern = lower(pattern) and pattern ~ '^(@|[^@\s]+@)[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  note text,
  added_at timestamptz not null default now(),
  added_by text
);
alter table public.banned_emails enable row level security;
drop policy if exists "developers read banned emails" on public.banned_emails;
create policy "developers read banned emails" on public.banned_emails for select to authenticated using (public.is_developer());

create or replace function public.email_is_banned(p_email text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.banned_emails b
    where lower(coalesce(p_email, '')) = b.pattern
       or (b.pattern like '@%' and lower(coalesce(p_email, '')) like '%' || b.pattern)
  );
$$;
revoke all on function public.email_is_banned(text) from public, anon, authenticated;

-- A blocked email can't make a new account. The developer's own email is never blocked.
create or replace function public.block_banned_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null
     and public.email_is_banned(new.email)
     and not exists (select 1 from public.developers d where d.email = lower(new.email)) then
    raise exception 'This email can''t be used on MIMO.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.block_banned_signup() from public, anon, authenticated;

drop trigger if exists block_banned_signup on auth.users;
create trigger block_banned_signup before insert on auth.users
  for each row execute function public.block_banned_signup();

-- Is the signed-in account blocked? The app shows a "suspended" page when it is.
create or replace function public.my_ban_status()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce((
    select (u.banned_until is not null and u.banned_until > now()) or public.email_is_banned(u.email)
    from auth.users u where u.id = auth.uid()
  ), false) and not public.is_developer();
$$;
revoke all on function public.my_ban_status() from public, anon;
grant execute on function public.my_ban_status() to authenticated;

-- Blocked accounts leave the member list on the news page.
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
    and (u.banned_until is null or u.banned_until <= now())
    and not public.email_is_banned(u.email)
  order by u.created_at
  limit 1000;
$$;
revoke all on function public.announcement_members() from public;
grant execute on function public.announcement_members() to anon, authenticated;
