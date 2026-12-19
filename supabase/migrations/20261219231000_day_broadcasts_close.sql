-- "Close for everyone": a row with day_id 'close' in day_broadcasts. Closing has no wait,
-- and a close doesn't count toward the one-minute wait between windows.
-- (Applied in prod on 2026-12-19; see the Supabase migration "day_broadcasts_close".)

create or replace function public.broadcast_special_day(p_day text, p_moment boolean default false)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  last_at timestamptz;
  row_id bigint;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_day not in ('yilbasi', '12-mart', '18-mart', '23-nisan', '1-mayis', '19-mayis', '15-temmuz', '30-agustos', '29-ekim', '10-kasim', '24-kasim') then
    raise exception 'unknown day';
  end if;
  if p_moment and p_day <> '10-kasim' then
    raise exception 'the minute is only for 10-kasim';
  end if;

  perform pg_advisory_xact_lock(hashtext('day_broadcasts'));
  select max(sent_at) into last_at from public.day_broadcasts where day_id <> 'close';
  if last_at is not null and last_at > now() - interval '60 seconds' then
    raise exception 'wait %', ceil(extract(epoch from (last_at + interval '60 seconds' - now())))::int;
  end if;

  insert into public.day_broadcasts (day_id, moment) values (p_day, p_moment) returning id into row_id;
  insert into public.day_broadcast_log (broadcast_id, day_id, moment, sent_by, sent_email)
    values (row_id, p_day, p_moment, auth.uid(), lower(coalesce(auth.jwt() ->> 'email', '')));
  return json_build_object('id', row_id, 'sent_at', now());
end;
$$;

create or replace function public.close_special_day_broadcast()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  row_id bigint;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.day_broadcasts (day_id, moment) values ('close', false) returning id into row_id;
  insert into public.day_broadcast_log (broadcast_id, day_id, moment, sent_by, sent_email)
    values (row_id, 'close', false, auth.uid(), lower(coalesce(auth.jwt() ->> 'email', '')));
  return json_build_object('id', row_id, 'sent_at', now());
end;
$$;

revoke all on function public.close_special_day_broadcast() from public, anon;
grant execute on function public.close_special_day_broadcast() to authenticated;
