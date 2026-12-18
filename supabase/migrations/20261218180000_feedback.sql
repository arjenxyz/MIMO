-- Reports and ideas from learners, in one place.
--
-- Anyone (signed in or not) can send one through submit_feedback(). Nobody can
-- read the table except a developer (is_developer) or the service role, so the
-- developer panel and Arjen's own desktop app can list them. Word reports from
-- the "Report a mistake" button keep going to entry_reports (three of them still
-- hide an entry) and are copied here as kind 'word'.
--
-- Nothing here changes or deletes existing data.

create table if not exists public.feedback (
  id bigserial primary key,
  kind text not null check (kind in ('bug', 'idea', 'word', 'other')),
  message text not null check (char_length(message) between 1 and 2000),
  page text check (char_length(page) <= 200),
  target text check (char_length(target) <= 200),
  context jsonb not null default '{}'::jsonb,
  user_id uuid references auth.users (id) on delete set null,
  user_email text,
  device text check (char_length(device) <= 80),
  status text not null default 'new' check (status in ('new', 'reviewing', 'resolved')),
  dev_note text check (char_length(dev_note) <= 1000),
  source text not null default 'app' check (source in ('app', 'entry_report')),
  source_id bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_id)
);

create index if not exists feedback_created_idx on public.feedback (created_at desc);
create index if not exists feedback_status_idx on public.feedback (status, created_at desc);

alter table public.feedback enable row level security;

create policy "developers read feedback" on public.feedback for select using (public.is_developer());
-- No insert, update or delete policies: writes go through the functions below.

-- Send a report or an idea. Returns the new id.
create or replace function public.submit_feedback(
  p_kind text,
  p_message text,
  p_page text default null,
  p_target text default null,
  p_context jsonb default '{}'::jsonb,
  p_device text default null
)
returns bigint
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_device text := nullif(left(coalesce(p_device, ''), 80), '');
  v_recent int;
  v_id bigint;
begin
  -- A session whose account was deleted still has a uid: send it as a guest then.
  if v_uid is not null and not exists (select 1 from auth.users where id = v_uid) then
    v_uid := null;
  end if;
  if p_kind not in ('bug', 'idea', 'word', 'other') then
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_message, ''))) < 3 then
    raise exception 'message too short' using errcode = '22023';
  end if;
  if p_context is not null and (jsonb_typeof(p_context) <> 'object' or pg_column_size(p_context) > 4000) then
    raise exception 'context too large' using errcode = '22023';
  end if;
  if v_uid is null and v_device is null then
    raise exception 'missing device' using errcode = '22023';
  end if;

  -- At most 10 an hour from one account or device.
  select count(*) into v_recent from feedback
  where source = 'app' and created_at > now() - interval '1 hour'
    and (case when v_uid is not null then user_id = v_uid else device = v_device end);
  if v_recent >= 10 then
    raise exception 'too many reports, try again later' using errcode = '54000';
  end if;

  insert into feedback (kind, message, page, target, context, user_id, user_email, device)
  values (
    p_kind,
    left(btrim(p_message), 2000),
    nullif(left(coalesce(p_page, ''), 200), ''),
    nullif(left(coalesce(p_target, ''), 200), ''),
    coalesce(p_context, '{}'::jsonb),
    v_uid,
    case when v_uid is not null then lower(auth.jwt() ->> 'email') end,
    v_device
  )
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.submit_feedback(text, text, text, text, jsonb, text) from public;
grant execute on function public.submit_feedback(text, text, text, text, jsonb, text) to anon, authenticated;

-- Copy word reports here. A failure never stops the word report itself.
create or replace function public.feedback_from_entry_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
begin
  begin
    if new.reporter ~ '^[0-9a-f-]{36}$' then
      v_uid := new.reporter::uuid;
    end if;
    insert into feedback (kind, message, target, context, user_id, user_email, device, source, source_id, created_at, updated_at)
    values (
      'word',
      coalesce(nullif(btrim(new.reason), ''), 'Marked as wrong: ' || new.field),
      new.sense_id,
      jsonb_build_object('field', new.field),
      (select id from auth.users where id = v_uid),
      (select lower(email) from auth.users where id = v_uid),
      case when new.reporter like 'device:%' then left(substr(new.reporter, 8), 80) end,
      'entry_report',
      new.id,
      new.created_at,
      new.created_at
    )
    on conflict (source, source_id) do nothing;
  exception when others then
    null;
  end;
  return new;
end $$;

create trigger entry_reports_to_feedback after insert on public.entry_reports
  for each row execute function public.feedback_from_entry_report();

-- The word reports sent before this table existed.
insert into public.feedback (kind, message, target, context, user_id, user_email, device, source, source_id, created_at, updated_at)
select
  'word',
  coalesce(nullif(btrim(r.reason), ''), 'Marked as wrong: ' || r.field),
  r.sense_id,
  jsonb_build_object('field', r.field),
  u.id,
  lower(u.email),
  case when r.reporter like 'device:%' then left(substr(r.reporter, 8), 80) end,
  'entry_report',
  r.id,
  r.created_at,
  r.created_at
from public.entry_reports r
left join auth.users u on u.id::text = r.reporter
on conflict (source, source_id) do nothing;

-- Developer panel: the list, newest first, with the word for word reports.
create or replace function public.admin_feedback(p_status text default null, p_limit int default 300)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.admin_guard();
  return coalesce((
    select json_agg(row_to_json(x) order by x.created_at desc)
    from (
      select f.id, f.kind, f.message, f.page, f.target, f.context, f.user_email, f.device, f.status, f.dev_note,
             f.source, f.created_at, f.updated_at,
             (select l.lemma from senses s join lexemes l on l.id = s.lexeme_id where s.id = f.target) as lemma
      from feedback f
      where p_status is null or f.status = p_status
      order by f.created_at desc
      limit greatest(1, least(coalesce(p_limit, 300), 1000))
    ) x
  ), '[]'::json);
end $$;

-- Developer panel: move a report along (new, reviewing, resolved) and keep a note.
create or replace function public.admin_feedback_set(p_id bigint, p_status text, p_note text default null)
returns json
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v json;
begin
  perform public.admin_guard();
  if p_status not in ('new', 'reviewing', 'resolved') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  update feedback
  set status = p_status,
      dev_note = coalesce(nullif(left(btrim(coalesce(p_note, '')), 1000), ''), dev_note),
      updated_at = now()
  where id = p_id;
  select row_to_json(f) into v from feedback f where f.id = p_id;
  return v;
end $$;

revoke all on function public.admin_feedback(text, int) from public, anon;
revoke all on function public.admin_feedback_set(bigint, text, text) from public, anon;
grant execute on function public.admin_feedback(text, int) to authenticated, service_role;
grant execute on function public.admin_feedback_set(bigint, text, text) to authenticated, service_role;
revoke all on function public.feedback_from_entry_report() from public, anon, authenticated;

-- New reports reach open developer panels (and the desktop app) over Realtime.
-- Realtime checks the select policy above, so only developers get them.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feedback') then
    alter publication supabase_realtime add table public.feedback;
  end if;
end $$;
