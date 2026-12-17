-- Taboo can be locked from the developer panel like the other menu sections.
-- Only the list of known keys changes; locks already set stay as they are.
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
