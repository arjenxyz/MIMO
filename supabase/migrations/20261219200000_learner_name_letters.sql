-- Names are one word of letters only (Turkish letters included), the same rule as on the device.
create or replace function public.set_my_name(p_name text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text := normalize(btrim(coalesce(p_name, '')), NFC);
  v_have text;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select display_name into v_have from learners where id = v_uid;
  if v_have is not null and btrim(v_have) <> '' then
    return v_have;
  end if;
  if char_length(v_name) not between 2 and 16
     or v_name !~ '^[A-Za-zÀ-ÖØ-öø-ɏ]+$'
     or public.live_nick_problem(v_name) is not null then
    raise exception 'bad name' using errcode = '22023';
  end if;
  insert into learners (id, display_name) values (v_uid, v_name)
  on conflict (id) do update set display_name = excluded.display_name
  where learners.display_name is null or btrim(learners.display_name) = '';
  return v_name;
end $$;

revoke execute on function public.set_my_name(text) from public, anon;
grant execute on function public.set_my_name(text) to authenticated;
