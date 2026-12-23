-- The pixel wall was taken out of MIMO; its tables and functions go too (Arjen asked for this on Dec 23).
drop function if exists public.place_snapshot();
drop function if exists public.place_since(bigint);
drop function if exists public.place_code(smallint);
drop function if exists public.place_board();
drop function if exists public.place_me();
drop function if exists public.place_question();
drop function if exists public.place_answer(smallint);
drop function if exists public.place_pixel(smallint, smallint, smallint);
drop function if exists public.place_who(smallint, smallint);
drop function if exists public.place_wipe(smallint, smallint, smallint, smallint);
drop function if exists public.place_ban(uuid, text, integer);
drop function if exists public.place_unban(uuid);
drop function if exists public.place_bans_list();
drop function if exists public.place_guard();
drop function if exists public.place_blocked();
drop function if exists public.place_is_open();

do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'place_pixels') then
    alter publication supabase_realtime drop table public.place_pixels;
  end if;
end $$;

drop table if exists public.place_pixels;
drop table if exists public.place_log;
drop table if exists public.place_players;
drop table if exists public.place_bans;

-- The developer panel no longer knows the 'place' section.
update public.app_flags set value = value - 'place', updated_at = now() where key = 'module_locks' and value ? 'place';

create or replace function public.admin_set_module(p_key text, p_locked boolean, p_reason text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
begin
  perform public.admin_guard();
  if p_key not in ('today', 'packs', 'practice', 'progress', 'search', 'taboo') then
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
