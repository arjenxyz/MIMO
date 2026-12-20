-- Announcements: a chat-style page where the developer posts and everyone reads.
-- Only additions: one new table, three functions, and the table in the realtime publication.

create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  channel text not null default 'announcements' check (channel in ('announcements', 'updates')),
  body text not null check (char_length(body) between 1 and 4000),
  author_name text not null default 'Arjen',
  author_id uuid,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  hidden boolean not null default false
);

create index if not exists announcements_channel_created on public.announcements (channel, created_at desc);

alter table public.announcements enable row level security;

drop policy if exists "everyone reads announcements" on public.announcements;
create policy "everyone reads announcements" on public.announcements
  for select to anon, authenticated
  using (not hidden or public.is_developer());

create or replace function public.post_announcement(p_channel text, p_body text)
returns public.announcements
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.announcements;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.announcements (channel, body, author_id)
    values (p_channel, btrim(p_body), auth.uid())
    returning * into r;
  return r;
end;
$$;

create or replace function public.edit_announcement(p_id bigint, p_body text)
returns public.announcements
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.announcements;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.announcements set body = btrim(p_body), edited_at = now() where id = p_id returning * into r;
  return r;
end;
$$;

-- Hiding, not deleting: a post can be brought back.
create or replace function public.hide_announcement(p_id bigint, p_hidden boolean default true)
returns public.announcements
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.announcements;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.announcements set hidden = p_hidden where id = p_id returning * into r;
  return r;
end;
$$;

revoke all on function public.post_announcement(text, text) from public, anon;
revoke all on function public.edit_announcement(bigint, text) from public, anon;
revoke all on function public.hide_announcement(bigint, boolean) from public, anon;
grant execute on function public.post_announcement(text, text) to authenticated;
grant execute on function public.edit_announcement(bigint, text) to authenticated;
grant execute on function public.hide_announcement(bigint, boolean) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'announcements'
  ) then
    alter publication supabase_realtime add table public.announcements;
  end if;
end $$;
