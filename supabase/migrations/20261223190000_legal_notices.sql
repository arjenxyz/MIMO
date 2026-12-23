-- Who was told by email about a change to the legal texts, and when. Only the server reads and writes it.
create table if not exists public.legal_notices (
  change_key text not null check (char_length(change_key) between 1 and 80),
  user_id uuid not null references auth.users(id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (change_key, user_id)
);
alter table public.legal_notices enable row level security;
revoke all on public.legal_notices from anon, authenticated;
grant select, insert, update on public.legal_notices to service_role;
