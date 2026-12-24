-- The way into The Dock: a member reads JUSTO's rules, accepts them, and gets the role "Member".
create table if not exists public.dock_accepts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version integer not null,
  at timestamptz not null default now()
);
alter table public.dock_accepts enable row level security;
revoke all on public.dock_accepts from anon, authenticated;

-- The same number as DOCK_RULES_VERSION in lib/dockRules.ts. A higher one asks everybody again.
create or replace function public.dock_rules_version()
returns integer language sql immutable set search_path = public as $$ select 1 $$;

-- May this person come in? The developer always.
create or replace function public.dock_in()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_developer() or exists (select 1 from public.dock_accepts a where a.user_id = auth.uid() and a.version >= public.dock_rules_version());
$$;

insert into public.chat_roles (name, color, position) values ('Member', '#2b43d8', 100) on conflict (name) do nothing;

create or replace function public.dock_accept(p_version integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  -- The page showed older rules than these.
  if p_version is distinct from public.dock_rules_version() then raise exception 'old rules' using errcode = 'P0001'; end if;
  insert into public.dock_accepts (user_id, version) values (uid, p_version) on conflict (user_id) do update set version = excluded.version, at = now();
  insert into public.chat_member_roles (user_id, role_id) select uid, r.id from public.chat_roles r where r.name = 'Member' on conflict do nothing;
  return true;
end $$;
revoke all on function public.dock_rules_version(), public.dock_in(), public.dock_accept(integer) from public, anon, authenticated;
grant execute on function public.dock_in() to anon, authenticated;
grant execute on function public.dock_rules_version(), public.dock_accept(integer) to authenticated;
