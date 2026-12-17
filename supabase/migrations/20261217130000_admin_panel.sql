-- Developer panel, second version.
--
-- The panel signs in with ArjenHub, not with a Supabase session. Its requests go
-- to the edge function dev-admin, which checks the ArjenHub token against
-- ArjenHub's /userinfo and the email against public.developers, then calls the
-- functions below with the service role. So every admin function accepts either
-- a developer's own session or the service role, and nobody else.
--
-- Nothing here deletes learner data. A pack is hidden, never deleted, so devices
-- that already have it keep it and its progress.

create or replace function public.is_developer()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.role() = 'service_role', false) or exists (
    select 1 from public.developers d
    where auth.uid() is not null and d.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Packs: hide from the list of packs to add, or lock with a reason learners see.
alter table public.packs add column if not exists hidden boolean not null default false;
alter table public.packs add column if not exists locked boolean not null default false;
alter table public.packs add column if not exists lock_reason text
  check (lock_reason in ('updating', 'error', 'soon', 'maintenance', 'other'));
alter table public.packs add column if not exists lock_note text check (char_length(lock_note) <= 280);
alter table public.packs add column if not exists locked_at timestamptz;

-- Menu sections that can be locked: {"packs": {"locked": true, "reason": "updating", "note": null, "since": "..."}}.
-- app_flags is already readable by anyone and sent over Realtime.
insert into public.app_flags (key, value) values ('module_locks', '{}'::jsonb) on conflict (key) do nothing;

create or replace function public.admin_guard()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

-- Everyone who signed up, newest first, with what they have done.
create or replace function public.admin_users()
returns json language plpgsql stable security definer set search_path = public, auth as $$
begin
  perform public.admin_guard();
  return coalesce((
    select json_agg(u order by u.created_at desc) from (
      select
        au.id,
        au.email,
        coalesce(au.raw_user_meta_data ->> 'full_name', au.raw_user_meta_data ->> 'name', l.display_name) as name,
        coalesce(au.raw_user_meta_data ->> 'avatar_url', au.raw_user_meta_data ->> 'picture') as avatar,
        coalesce(au.raw_app_meta_data ->> 'provider', 'email') as provider,
        au.created_at,
        au.last_sign_in_at,
        l.daily_new,
        (select count(*) from learner_packs lp where lp.user_id = au.id) as packs,
        (select count(*) from review_log r where r.user_id = au.id) as reviews,
        (select count(*) from review_log r where r.user_id = au.id and r.reviewed_at > now() - interval '7 days') as reviews_7d,
        (select count(distinct r.sense_id) from review_log r where r.user_id = au.id) as senses,
        (select max(r.reviewed_at) from review_log r where r.user_id = au.id) as last_review
      from auth.users au
      left join learners l on l.id = au.id
      limit 1000
    ) u
  ), '[]'::json);
end $$;

-- Every official pack with its state and how many learners have it.
create or replace function public.admin_packs()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return coalesce((
    select json_agg(x order by x.name collate "C") from (
      select p.id, p.name, p.description, p.color, p.version, p.updated_at,
        p.hidden, p.locked, p.lock_reason, p.lock_note, p.locked_at,
        (select count(*) from pack_items i where i.pack_id = p.id) as items,
        (select count(*) from learner_packs lp where lp.pack_id = p.id) as learners
      from packs p where p.kind = 'official'
    ) x
  ), '[]'::json);
end $$;

create or replace function public.admin_pack_update(p_id text, p_patch jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_locked boolean;
begin
  perform public.admin_guard();
  v_locked := case when p_patch ? 'locked' then (p_patch ->> 'locked')::boolean end;
  update packs set
    name = coalesce(nullif(left(btrim(p_patch ->> 'name'), 80), ''), name),
    description = case when p_patch ? 'description' then nullif(left(btrim(p_patch ->> 'description'), 280), '') else description end,
    color = case when p_patch ? 'color' then nullif(p_patch ->> 'color', '') else color end,
    hidden = coalesce((p_patch ->> 'hidden')::boolean, hidden),
    locked = coalesce(v_locked, locked),
    lock_reason = case when v_locked is false then null when v_locked then coalesce(p_patch ->> 'lock_reason', 'updating') else lock_reason end,
    lock_note = case when v_locked is false then null when v_locked then nullif(left(btrim(coalesce(p_patch ->> 'lock_note', '')), 280), '') else lock_note end,
    locked_at = case when v_locked is false then null when v_locked and not locked then now() else locked_at end,
    updated_at = now()
  where id = p_id and kind = 'official';
  if not found then
    raise exception 'pack not found' using errcode = 'P0002';
  end if;
  return (select row_to_json(p) from packs p where p.id = p_id);
end $$;

-- A new official pack starts hidden, so nobody sees it before it has words.
create or replace function public.admin_pack_create(p_name text, p_description text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_id text;
  v_name text := nullif(left(btrim(coalesce(p_name, '')), 80), '');
begin
  perform public.admin_guard();
  if v_name is null then
    raise exception 'name required' using errcode = '22023';
  end if;
  v_id := 'custom-' || to_char(now(), 'YYMMDDHH24MISS');
  insert into packs (id, kind, name, description, visibility, version, hidden, updated_at)
  values (v_id, 'official', v_name, nullif(left(btrim(coalesce(p_description, '')), 280), ''), 'public', 1, true, now());
  return (select row_to_json(p) from packs p where p.id = v_id);
end $$;

-- The words of a pack, in order.
create or replace function public.admin_pack_items(p_id text)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return coalesce((
    select json_agg(json_build_object(
      'position', i.position, 'sense_id', i.sense_id,
      'lemma', coalesce(l.lemma, i.lemma), 'pos', l.pos, 'cefr', l.cefr, 'tr', s.tr, 'status', l.status
    ) order by i.position)
    from pack_items i
    left join senses s on s.id = i.sense_id
    left join lexemes l on l.id = s.lexeme_id
    where i.pack_id = p_id
  ), '[]'::json);
end $$;

-- Meanings to add to a pack, found by word.
create or replace function public.admin_search_senses(p_q text)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return coalesce((
    select json_agg(x) from (
      select s.id as sense_id, l.lemma, l.pos, l.cefr, s.tr, s.position
      from lexemes l join senses s on s.lexeme_id = l.id
      where l.status = 'live' and l.lemma ilike replace(replace(lower(btrim(p_q)), '%', ''), '_', '') || '%'
      order by (lower(l.lemma) = lower(btrim(p_q))) desc, length(l.lemma), l.lemma, s.position
      limit 30
    ) x
  ), '[]'::json);
end $$;

create or replace function public.admin_pack_add(p_id text, p_sense_id text)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  if exists (select 1 from pack_items where pack_id = p_id and sense_id = p_sense_id) then
    return public.admin_pack_items(p_id);
  end if;
  insert into pack_items (pack_id, position, sense_id, lemma)
  select p_id, coalesce((select max(position) from pack_items where pack_id = p_id), 0) + 1, s.id, l.lemma
  from senses s join lexemes l on l.id = s.lexeme_id where s.id = p_sense_id;
  update packs set version = version + 1, updated_at = now() where id = p_id;
  return public.admin_pack_items(p_id);
end $$;

-- Takes a meaning out of a pack. Learners keep their answers for it.
create or replace function public.admin_pack_remove(p_id text, p_sense_id text)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  delete from pack_items where pack_id = p_id and sense_id = p_sense_id;
  update packs set version = version + 1, updated_at = now() where id = p_id;
  return public.admin_pack_items(p_id);
end $$;

create or replace function public.admin_set_module(p_key text, p_locked boolean, p_reason text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
begin
  perform public.admin_guard();
  if p_key not in ('today', 'packs', 'practice', 'progress', 'search') then
    raise exception 'unknown module' using errcode = '22023';
  end if;
  select coalesce(value, '{}'::jsonb) into v from app_flags where key = 'module_locks';
  if p_locked then
    v := coalesce(v, '{}'::jsonb) || jsonb_build_object(p_key, jsonb_build_object(
      'locked', true,
      'reason', coalesce(p_reason, 'updating'),
      'note', nullif(left(btrim(coalesce(p_note, '')), 280), ''),
      'since', now()));
  else
    v := coalesce(v, '{}'::jsonb) - p_key;
  end if;
  insert into app_flags (key, value, updated_at) values ('module_locks', v, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return v;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'admin_guard()', 'admin_users()', 'admin_packs()', 'admin_pack_update(text, jsonb)',
    'admin_pack_create(text, text)', 'admin_pack_items(text)', 'admin_search_senses(text)',
    'admin_pack_add(text, text)', 'admin_pack_remove(text, text)', 'admin_set_module(text, boolean, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
grant execute on function public.dev_status() to service_role;
grant execute on function public.dev_set_practice_open(boolean) to service_role;
grant execute on function public.dev_set_maintenance(boolean, text) to service_role;
