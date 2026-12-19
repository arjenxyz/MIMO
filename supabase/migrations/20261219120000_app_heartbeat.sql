-- A daily check keeps the free Supabase project from pausing after a quiet week.
-- The server writes one row per check with its secret key; only developers read them.
create table if not exists public.app_heartbeat (
  id bigint generated always as identity primary key,
  checked_at timestamptz not null default now(),
  ok boolean not null,
  ms int,
  error text,
  discord int,
  source text not null default 'cron'
);
alter table public.app_heartbeat enable row level security;

create or replace function public.dev_heartbeat(p_limit int default 7)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return coalesce((
    select json_agg(h order by h.checked_at desc)
    from (select id, checked_at, ok, ms, error, discord, source from app_heartbeat order by checked_at desc limit least(greatest(p_limit, 1), 50)) h
  ), '[]'::json);
end $$;

revoke all on function public.dev_heartbeat(int) from public;
grant execute on function public.dev_heartbeat(int) to authenticated;
