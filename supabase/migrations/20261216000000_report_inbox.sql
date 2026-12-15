-- Error reports inbox for the developer, and a push to ArjenHub when one arrives.
--
-- The developer panel lists reports (newest first), opens one, and marks it
-- resolved. Reporter ids never leave the database.
--
-- ArjenHub push: when a report is inserted, MIMO posts a short JSON message to
-- the address saved in Vault as 'arjenhub_notify_url', with the Vault secret
-- 'arjenhub_notify_token' as a Bearer token. Until both are saved nothing is
-- sent, so this migration is safe to apply before ArjenHub is ready.
--   select vault.create_secret('https://…', 'arjenhub_notify_url');
--   select vault.create_secret('…', 'arjenhub_notify_token');

create extension if not exists pg_net with schema extensions;

alter table public.entry_reports add column if not exists resolved_at timestamptz;
create index if not exists entry_reports_open_idx on public.entry_reports (created_at desc) where resolved_at is null;

create or replace function public.dev_reports(p_open boolean default true, p_limit integer default 50)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return coalesce((
    select json_agg(r order by r.created_at desc)
    from (
      select e.id, e.sense_id, l.lemma, l.cefr, l.status as lexeme_status, s.tr, s.en,
             e.field, e.reason, e.created_at, e.resolved_at,
             (select count(*) from entry_reports x where x.sense_id = e.sense_id) as same_sense
      from entry_reports e
      join senses s on s.id = e.sense_id
      join lexemes l on l.id = s.lexeme_id
      where (e.resolved_at is null) = p_open
      order by e.created_at desc
      limit least(greatest(p_limit, 1), 200)
    ) r
  ), '[]'::json);
end $$;

create or replace function public.dev_resolve_report(p_id bigint, p_resolved boolean default true)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update entry_reports set resolved_at = case when p_resolved then now() end where id = p_id;
  return found;
end $$;

revoke all on function public.dev_reports(boolean, integer) from public, anon;
revoke all on function public.dev_resolve_report(bigint, boolean) from public, anon;
grant execute on function public.dev_reports(boolean, integer) to authenticated;
grant execute on function public.dev_resolve_report(bigint, boolean) to authenticated;

create or replace function public.notify_arjenhub_report()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  v_url text;
  v_token text;
  v_lemma text;
  v_tr text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'arjenhub_notify_url';
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'arjenhub_notify_token';
  if v_url is null or v_token is null then
    return new;
  end if;
  select l.lemma, s.tr into v_lemma, v_tr from senses s join lexemes l on l.id = s.lexeme_id where s.id = new.sense_id;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_token),
    body := jsonb_build_object(
      'app', 'mimo',
      'type', 'entry_report',
      'id', new.id,
      'title', 'MIMO: hata bildirimi',
      'body', coalesce(v_lemma, new.sense_id) || ' · ' || new.field || coalesce(' · ' || nullif(new.reason, ''), ''),
      'lemma', v_lemma,
      'tr', v_tr,
      'field', new.field,
      'reason', new.reason,
      'created_at', new.created_at
    )
  );
  return new;
exception when others then
  -- A failed push must never stop the report itself.
  return new;
end $$;

drop trigger if exists entry_reports_notify on public.entry_reports;
create trigger entry_reports_notify after insert on public.entry_reports
  for each row execute function public.notify_arjenhub_report();
