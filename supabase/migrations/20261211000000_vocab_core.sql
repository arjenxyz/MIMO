-- MIMO vocabulary core.
-- New tables only; old tables stay untouched so the legacy branch keeps working.
-- Run in the Supabase SQL editor, or with `supabase db push`.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Content: dictionary entries and DET items. Read by everyone, written by the
-- server (service role) only.
-- ---------------------------------------------------------------------------

create table if not exists public.lexemes (
  id text primary key default gen_random_uuid()::text,
  lemma text not null,
  pos text not null,
  ipa text,
  cefr text check (cefr in ('A1','A2','B1','B2','C1','C2')),
  freq_rank integer,
  family text[] not null default '{}',
  -- Confusable pairs come from a hand-kept list, never from the model.
  confusables jsonb not null default '[]',
  quality text not null default 'ai_verified' check (quality in ('human','ai_verified')),
  status text not null default 'draft' check (status in ('draft','live','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lemma, pos)
);

create table if not exists public.senses (
  id text primary key default gen_random_uuid()::text,
  lexeme_id text not null references public.lexemes (id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  tr text not null,
  en text not null,
  collocations text[] not null default '{}',
  synonyms text[] not null default '{}',
  accepted text[] not null default '{}',
  forms text[] not null default '{}',
  hint_tr text,
  has_recall boolean not null default true,
  unique (lexeme_id, position)
);

create table if not exists public.examples (
  id bigserial primary key,
  sense_id text not null references public.senses (id) on delete cascade,
  en text not null,
  tr text,
  form text not null,
  source text
);
create index if not exists examples_sense_idx on public.examples (sense_id);

create table if not exists public.det_items (
  id bigserial primary key,
  kind text not null check (kind in ('read_complete','listen_type')),
  title text,
  -- read_complete: "The agency plans to [[send:2]] a rover ..."; listen_type: plain sentence
  body text not null,
  answers text[] not null default '{}',
  cefr text,
  topic text,
  set_date date,
  sense_links text[] not null default '{}',
  status text not null default 'live' check (status in ('live','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists det_items_set_idx on public.det_items (kind, set_date desc);

-- ---------------------------------------------------------------------------
-- Packs: official lists and user packs share one shape.
-- ---------------------------------------------------------------------------

create table if not exists public.packs (
  id text primary key default gen_random_uuid()::text,
  owner_id uuid references auth.users (id) on delete cascade,
  kind text not null default 'user' check (kind in ('official','user')),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 400),
  color text not null default '#2b44d6',
  visibility text not null default 'private' check (visibility in ('private','link','public')),
  share_code text unique,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  check ((kind = 'official') = (owner_id is null))
);

create table if not exists public.pack_items (
  pack_id text not null references public.packs (id) on delete cascade,
  position integer not null,
  sense_id text references public.senses (id) on delete set null,
  -- A user's own word before the dictionary has it: a full Entry as JSON.
  custom jsonb,
  lemma text not null,
  primary key (pack_id, position),
  check (sense_id is not null or custom is not null)
);
create index if not exists pack_items_sense_idx on public.pack_items (sense_id);

-- How many devices added a pack. Only a counter; the pack itself lives on the device.
alter table public.packs add column if not exists installs integer not null default 0;
create index if not exists packs_library_idx on public.packs (visibility, installs desc) where kind = 'user';

-- ---------------------------------------------------------------------------
-- Learners. Guests keep the same records in IndexedDB.
-- ---------------------------------------------------------------------------

create table if not exists public.learners (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  university text,
  department text,
  goal text check (goal in ('academic','exam','faculty')),
  daily_new smallint not null default 10 check (daily_new between 0 and 50),
  review_cap smallint not null default 120 check (review_cap between 20 and 500),
  retention real not null default 0.9 check (retention between 0.7 and 0.97),
  catch_up_active boolean not null default false,
  timezone text not null default 'Europe/Istanbul',
  created_at timestamptz not null default now()
);

create table if not exists public.learner_packs (
  user_id uuid not null references auth.users (id) on delete cascade,
  pack_id text not null references public.packs (id) on delete cascade,
  active boolean not null default true,
  added_at timestamptz not null default now(),
  primary key (user_id, pack_id)
);

-- Source of truth: append-only. Ids are made on the device.
create table if not exists public.review_log (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  sense_id text not null,
  facet text not null check (facet in ('recognize','recall','context','listen')),
  grade smallint not null check (grade between 1 and 4),
  correct boolean not null,
  answer text check (char_length(answer) <= 200),
  ms integer not null default 0,
  reviewed_at timestamptz not null,
  device_id text not null,
  received_at timestamptz not null default now()
);
create index if not exists review_log_user_idx on public.review_log (user_id, reviewed_at);

-- A device clock may not be ahead of the server.
create or replace function public.clamp_review_time()
returns trigger language plpgsql as $$
begin
  if new.reviewed_at > now() then new.reviewed_at := now(); end if;
  return new;
end $$;
drop trigger if exists review_log_clamp on public.review_log;
create trigger review_log_clamp before insert on public.review_log
  for each row execute function public.clamp_review_time();

-- Cache rebuilt from review_log on the device; kept for stats and admin views.
create table if not exists public.cards (
  user_id uuid not null references auth.users (id) on delete cascade,
  sense_id text not null,
  facet text not null check (facet in ('recognize','recall','context','listen')),
  due timestamptz not null,
  stability real not null,
  difficulty real not null,
  reps integer not null,
  lapses integer not null,
  state smallint not null,
  last_review timestamptz,
  leech boolean not null default false,
  primary key (user_id, sense_id, facet)
);

-- ---------------------------------------------------------------------------
-- Generation queue and quality reports.
-- ---------------------------------------------------------------------------

create table if not exists public.gen_jobs (
  id bigserial primary key,
  kind text not null check (kind in ('word','det_read','det_listen','examples')),
  key text not null,
  payload jsonb not null default '{}',
  requests integer not null default 1,
  requested_by uuid,
  status text not null default 'queued' check (status in ('queued','running','done','failed','review')),
  attempts smallint not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, key)
);
create index if not exists gen_jobs_queue_idx on public.gen_jobs (status, requests desc, created_at);

create table if not exists public.gen_runs (
  id bigserial primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  model_calls integer not null default 0,
  jobs_done integer not null default 0,
  jobs_failed integer not null default 0,
  note text
);

create table if not exists public.entry_reports (
  id bigserial primary key,
  sense_id text not null references public.senses (id) on delete cascade,
  field text not null,
  reason text check (char_length(reason) <= 300),
  reporter text not null,
  created_at timestamptz not null default now(),
  unique (sense_id, reporter)
);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.lexemes enable row level security;
alter table public.senses enable row level security;
alter table public.examples enable row level security;
alter table public.det_items enable row level security;
alter table public.packs enable row level security;
alter table public.pack_items enable row level security;
alter table public.learners enable row level security;
alter table public.learner_packs enable row level security;
alter table public.review_log enable row level security;
alter table public.cards enable row level security;
alter table public.gen_jobs enable row level security;
alter table public.gen_runs enable row level security;
alter table public.entry_reports enable row level security;

drop policy if exists "live lexemes are public" on public.lexemes;
create policy "live lexemes are public" on public.lexemes for select using (status = 'live');

drop policy if exists "senses of live lexemes are public" on public.senses;
create policy "senses of live lexemes are public" on public.senses for select
  using (exists (select 1 from public.lexemes l where l.id = lexeme_id and l.status = 'live'));

drop policy if exists "examples of live senses are public" on public.examples;
create policy "examples of live senses are public" on public.examples for select
  using (exists (select 1 from public.senses s join public.lexemes l on l.id = s.lexeme_id
                 where s.id = sense_id and l.status = 'live'));

drop policy if exists "live det items are public" on public.det_items;
create policy "live det items are public" on public.det_items for select using (status = 'live');

drop policy if exists "readable packs" on public.packs;
create policy "readable packs" on public.packs for select
  using (kind = 'official' or visibility = 'public' or owner_id = auth.uid());
drop policy if exists "owners write packs" on public.packs;
create policy "owners write packs" on public.packs for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and kind = 'user');

drop policy if exists "readable pack items" on public.pack_items;
create policy "readable pack items" on public.pack_items for select
  using (exists (select 1 from public.packs p where p.id = pack_id
                 and (p.kind = 'official' or p.visibility = 'public' or p.owner_id = auth.uid())));
drop policy if exists "owners write pack items" on public.pack_items;
create policy "owners write pack items" on public.pack_items for all to authenticated
  using (exists (select 1 from public.packs p where p.id = pack_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.packs p where p.id = pack_id and p.owner_id = auth.uid()));

drop policy if exists "own learner row" on public.learners;
create policy "own learner row" on public.learners for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "own learner packs" on public.learner_packs;
create policy "own learner packs" on public.learner_packs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "read own reviews" on public.review_log;
create policy "read own reviews" on public.review_log for select to authenticated using (user_id = auth.uid());
drop policy if exists "add own reviews" on public.review_log;
create policy "add own reviews" on public.review_log for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "own cards" on public.cards;
create policy "own cards" on public.cards for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- gen_jobs, gen_runs, entry_reports: no policies, reached only through the
-- functions below or the service role.

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- One dictionary entry in the client's Entry shape.
create or replace function public.entry_json(p_id text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', l.id, 'lemma', l.lemma, 'pos', l.pos, 'ipa', l.ipa, 'cefr', l.cefr,
    'family', to_jsonb(l.family), 'confusables', l.confusables, 'quality', l.quality,
    'senses', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'position', s.position, 'tr', s.tr, 'en', s.en,
        'collocations', to_jsonb(s.collocations), 'synonyms', to_jsonb(s.synonyms),
        'accepted', to_jsonb(s.accepted), 'forms', to_jsonb(s.forms),
        'hintTr', s.hint_tr, 'hasRecall', s.has_recall,
        'examples', (select coalesce(jsonb_agg(jsonb_build_object('en', e.en, 'tr', e.tr, 'form', e.form) order by e.id), '[]')
                     from examples e where e.sense_id = s.id)
      ) order by s.position), '[]')
      from senses s where s.lexeme_id = l.id
    )
  )
  from lexemes l where l.id = p_id and l.status = 'live';
$$;

create or replace function public.entry_by_id(p_id text)
returns jsonb language sql stable as $$ select public.entry_json(p_id) $$;

-- Entries of a pack. Hidden or draft entries drop out.
create or replace function public.pack_entries(p_pack text)
returns jsonb language sql stable security definer set search_path = public as $$
  with items as (
    select pi.position, pi.sense_id, pi.custom, pi.lemma
    from pack_items pi
    join packs p on p.id = pi.pack_id
    where pi.pack_id = p_pack
      and (p.kind = 'official' or p.visibility in ('public','link') or p.owner_id = auth.uid())
  ),
  live as (
    select i.position, i.sense_id, s.lexeme_id
    from items i join senses s on s.id = i.sense_id join lexemes l on l.id = s.lexeme_id
    where l.status = 'live'
  )
  select jsonb_build_object(
    'senseIds', (select coalesce(jsonb_agg(x.id order by x.position), '[]') from (
                   select position, sense_id as id from live
                   union all
                   select position, custom #>> '{senses,0,id}' from items where sense_id is null) x),
    'entries', (select coalesce(jsonb_agg(public.entry_json(d.lexeme_id)), '[]') from (select distinct lexeme_id from live) d)
               || (select coalesce(jsonb_agg(i.custom), '[]') from items i where i.sense_id is null)
  );
$$;

-- A pack shared by link, readable without signing in.
create or replace function public.shared_pack(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'description', p.description, 'color', p.color,
    'version', p.version, 'updatedAt', p.updated_at, 'shareCode', p.share_code,
    'author', coalesce(lr.display_name, 'MIMO kullanıcısı'),
    'count', (select count(*) from pack_items i where i.pack_id = p.id)
  ) || public.pack_entries(p.id)
  from packs p left join learners lr on lr.id = p.owner_id
  where p.share_code = upper(p_code) and p.visibility in ('link','public');
$$;

-- Public library of packs that learners chose to publish.
create or replace function public.pack_library(p_query text default '', p_limit integer default 30, p_offset integer default 0)
returns table (id text, name text, description text, color text, version integer, updated_at timestamptz,
               author text, count bigint, installs integer, share_code text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.description, p.color, p.version, p.updated_at,
         coalesce(lr.display_name, 'MIMO kullanıcısı'),
         (select count(*) from pack_items i where i.pack_id = p.id),
         p.installs, p.share_code
  from packs p left join learners lr on lr.id = p.owner_id
  where p.kind = 'user' and p.visibility = 'public'
    and exists (select 1 from pack_items i where i.pack_id = p.id)
    and (coalesce(trim(p_query), '') = ''
         or p.name ilike '%' || trim(p_query) || '%'
         or p.description ilike '%' || trim(p_query) || '%')
  order by p.installs desc, p.updated_at desc
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

create or replace function public.note_install(p_pack text)
returns void language sql security definer set search_path = public as $$
  update packs set installs = installs + 1
  where id = p_pack and (kind = 'official' or visibility in ('public','link'));
$$;

-- Ask for a word the dictionary does not have. Signed-in users only, 30 a day.
create or replace function public.request_word(p_lemma text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_lemma text := lower(trim(p_lemma));
  v_today integer;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  if v_lemma !~ '^[a-z][a-z'' -]{1,40}$' then raise exception 'invalid word'; end if;
  if exists (select 1 from lexemes where lemma = v_lemma and status = 'live') then return 'exists'; end if;
  select count(*) into v_today from gen_jobs
    where requested_by = auth.uid() and created_at > now() - interval '1 day';
  insert into gen_jobs (kind, key, payload, requested_by)
    values ('word', v_lemma, jsonb_build_object('lemma', v_lemma), case when v_today < 30 then auth.uid() end)
  on conflict (kind, key) do update set requests = gen_jobs.requests + 1, updated_at = now();
  return 'queued';
end $$;

-- Report a wrong entry. Three different reporters hide it for review.
create or replace function public.report_entry(p_sense text, p_field text, p_reason text, p_device text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_reporter text := coalesce(auth.uid()::text, 'device:' || left(p_device, 64));
  v_count integer;
begin
  insert into entry_reports (sense_id, field, reason, reporter)
    values (p_sense, left(p_field, 40), left(p_reason, 300), v_reporter)
  on conflict (sense_id, reporter) do nothing;
  select count(*) into v_count from entry_reports where sense_id = p_sense;
  if v_count >= 3 then
    update lexemes set status = 'hidden', updated_at = now()
      where id = (select lexeme_id from senses where id = p_sense) and status = 'live';
  end if;
end $$;

-- Hand out queued jobs to one worker run; parallel runs never get the same job.
create or replace function public.claim_gen_jobs(p_limit integer)
returns setof public.gen_jobs language sql security definer set search_path = public as $$
  update gen_jobs j set status = 'running', attempts = j.attempts + 1, updated_at = now()
  where j.id in (
    select id from gen_jobs
    where status = 'queued' or (status = 'running' and updated_at < now() - interval '10 minutes')
    order by requests desc, created_at
    limit p_limit
    for update skip locked
  )
  returning j.*;
$$;

revoke all on function public.claim_gen_jobs(integer) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.claim_gen_jobs(integer) to service_role;
  end if;
end $$;
grant execute on function public.pack_entries(text) to anon, authenticated;
grant execute on function public.entry_by_id(text) to anon, authenticated;
grant execute on function public.shared_pack(text) to anon, authenticated;
grant execute on function public.pack_library(text, integer, integer) to anon, authenticated;
grant execute on function public.note_install(text) to anon, authenticated;
grant execute on function public.request_word(text) to authenticated;
grant execute on function public.report_entry(text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Carry over existing DET passages, if the old table is there.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.det_exercises') is not null and not exists (select 1 from public.det_items) then
    insert into public.det_items (kind, title, body, answers, topic, set_date)
    select 'read_complete', e.topic, e.question_text, string_to_array(e.correct_answer, '|'), e.topic, null
    from public.det_exercises e
    join public.det_question_types t on t.id = e.question_type_id
    where t.type_name = 'read_complete' and e.question_text like '%[[%';
  end if;
end $$;
