-- Nothing in The Dock opens before the rules are accepted: not only on the page, here too.
create or replace function public.chat_writer()
returns uuid language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if exists (select 1 from public.chat_timeouts t where t.user_id = uid and t.until > now()) then
    raise exception 'muted' using errcode = 'P0001';
  end if;
  if not public.dock_in() then raise exception 'accept the rules' using errcode = 'P0001'; end if;
  return uid;
end $$;

drop policy if exists "everyone reads announcements" on public.announcements;
drop policy if exists "members read announcements" on public.announcements;
create policy "members read announcements" on public.announcements for select using ((not hidden and (select public.dock_in())) or public.is_developer());
drop policy if exists "channels you may read" on public.chat_channels;
create policy "channels you may read" on public.chat_channels for select using ((select public.dock_in()) and (read_role is null or public.chat_has_role(read_role)));
drop policy if exists "members read messages" on public.chat_messages;
create policy "members read messages" on public.chat_messages for select to authenticated using (
  (select public.dock_in()) and exists (select 1 from public.chat_channels c where c.id = chat_messages.channel and public.chat_has_role(c.read_role)));
drop policy if exists "everyone reads member roles" on public.chat_member_roles;
drop policy if exists "members read member roles" on public.chat_member_roles;
create policy "members read member roles" on public.chat_member_roles for select using ((select public.dock_in()));

create or replace function public.watch_open()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.dock_in() and exists (
    select 1 from public.chat_channels c where c.id = 'watch-together' and not c.archived and public.chat_has_role(c.read_role));
$$;
create or replace function public.watch_in(p_room text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p_room = 'main' then public.watch_open()
    else public.dock_in() and exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = auth.uid() and m.status = 'joined') end;
$$;
create or replace function public.watch_knows(p_room text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p_room = 'main' then public.watch_open()
    else public.dock_in() and (exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = auth.uid() and m.status in ('invited', 'joined'))
      or (public.watch_open() and exists (select 1 from public.watch_room r where r.id = p_room and not public.dm_blocked(auth.uid(), r.owner_id)))) end;
$$;

create or replace function public.voice_list()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.j order by x.created_at, x.id), '[]'::jsonb) from (
    select r.created_at, r.id, jsonb_build_object(
      'id', r.id, 'name', r.name, 'open', r.open, 'owner', r.owner_id,
      'people', (select count(*) from public.voice_members m where m.room_id = r.id),
      'pass', r.owner_id = auth.uid() or exists (select 1 from public.voice_passes p where p.room_id = r.id and p.user_id = auth.uid() and p.ok),
      'out', exists (select 1 from public.voice_passes p where p.room_id = r.id and p.user_id = auth.uid() and not p.ok),
      'members', case when r.open or public.voice_in(r.id) then (
        select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'user', m.user_id, 'name', m.name, 'muted', m.muted, 'deaf', m.deaf, 'silenced', m.silenced) order by m.id), '[]'::jsonb)
        from public.voice_members m where m.room_id = r.id) end) j
    from public.voice_rooms r
    where auth.uid() is not null and public.dock_in() and (public.voice_in(r.id) or not public.dm_blocked(auth.uid(), r.owner_id))
    order by r.created_at limit 50) x;
$$;

-- Members see the members who came in. The developer sees every account. Everybody else sees only the developer's row.
create or replace function public.announcement_members()
returns table (id uuid, name text, avatar text, joined timestamptz, developer boolean)
language sql stable security definer set search_path = public, auth as $$
  select m.id, m.name, m.avatar, m.joined, m.developer from (
    select
      u.id,
      left(coalesce(
        nullif(btrim(l.display_name), ''),
        nullif(split_part(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')), ' ', 1), ''),
        'Member'
      ), 40) as name,
      case
        when coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture', '') like 'https://%'
        then coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
      end as avatar,
      u.created_at as joined,
      exists (select 1 from public.developers d where d.email = lower(coalesce(u.email, ''))) as developer,
      exists (select 1 from public.dock_accepts a where a.user_id = u.id and a.version >= public.dock_rules_version()) as inside
    from auth.users u
    left join public.learners l on l.id = u.id
    where u.deleted_at is null
      and not coalesce(u.is_anonymous, false)
      and (u.banned_until is null or u.banned_until <= now())
      and not public.email_is_banned(u.email)
    order by u.created_at
    limit 1000) m
  where m.developer or (public.dock_in() and m.inside) or public.is_developer();
$$;
-- It was for the visitors' panel, which is gone.
drop function if exists public.member_count();

drop policy if exists "members see who is here" on realtime.messages;
create policy "members see who is here" on realtime.messages for select to authenticated
  using (realtime.topic() like 'members:%' and extension = 'presence' and (select public.dock_in()));
drop policy if exists "members say they are here" on realtime.messages;
create policy "members say they are here" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'members:%' and extension = 'presence' and (select public.dock_in()));
