-- Maintenance mode.
--
-- While it is on, everyone but a developer sees the maintenance page. The state
-- sits in public.app_flags (already readable by anyone) under 'maintenance':
-- {"on": bool, "message": text|null, "since": timestamptz|null}.
-- Only a developer can change it, through dev_set_maintenance().

insert into public.app_flags (key, value)
values ('maintenance', '{"on": false, "message": null, "since": null}'::jsonb)
on conflict (key) do nothing;

create or replace function public.dev_set_maintenance(p_on boolean, p_message text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
begin
  if not public.is_developer() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  v := jsonb_build_object(
    'on', p_on,
    'message', case when p_on then nullif(left(btrim(coalesce(p_message, '')), 280), '') end,
    'since', case when p_on then now() end
  );
  insert into app_flags (key, value, updated_at) values ('maintenance', v, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return v;
end $$;

revoke all on function public.dev_set_maintenance(boolean, text) from public, anon;
grant execute on function public.dev_set_maintenance(boolean, text) to authenticated;
