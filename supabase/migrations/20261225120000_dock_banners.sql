-- A member chooses the banner of their own card: one of the pictures in lib/dockPictures.ts. Only the name is kept.
create table if not exists public.dock_banners (
  user_id uuid primary key references auth.users(id) on delete cascade,
  picture text not null check (picture ~ '^[a-z]{2,20}$')
);
alter table public.dock_banners enable row level security;
revoke all on public.dock_banners from anon, authenticated;
grant select on public.dock_banners to authenticated;
drop policy if exists "members see banners" on public.dock_banners;
create policy "members see banners" on public.dock_banners for select to authenticated using ((select public.dock_in()));

create or replace function public.dock_banner_save(p_picture text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.dock_banners (user_id, picture) values (uid, p_picture) on conflict (user_id) do update set picture = excluded.picture;
end $$;
revoke all on function public.dock_banner_save(text) from public, anon, authenticated;
grant execute on function public.dock_banner_save(text) to authenticated;

-- The picture over the channels is the same for everyone. The developer chooses it.
create or replace function public.community_settings_save(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  v := jsonb_build_object(
    'wotd_on', coalesce((p ->> 'wotd_on')::boolean, true),
    'wotd_hour', greatest(0, least(23, coalesce((p ->> 'wotd_hour')::int, 9))),
    'question_on', coalesce((p ->> 'question_on')::boolean, true),
    'updates_on', coalesce((p ->> 'updates_on')::boolean, true),
    'welcome', left(btrim(coalesce(p ->> 'welcome', '')), 500),
    'dm_on', coalesce((p ->> 'dm_on')::boolean, true),
    'picture', case when p ->> 'picture' ~ '^[a-z]{2,20}$' then p ->> 'picture' else 'hill' end);
  if public.chat_text_bad(v ->> 'welcome') then raise exception 'kind words' using errcode = 'P0001'; end if;
  insert into public.app_flags (key, value) values ('community_settings', v)
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.log_admin('settings', null, 'community settings');
end $$;
