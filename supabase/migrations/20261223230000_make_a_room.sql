-- The big #watch-together room is gone from the site. Its channel is now #make-a-room, where the bot's
-- message has the buttons; its row still turns all watch rooms on and off. Old videos and messages stay in the database.
-- Every member now sees every room in the list: its name, its admin and how many people are inside.
-- A room that isn't open is locked: people come in with its code or an invitation.

update public.chat_channels set name = 'make-a-room', topic = 'Make a room and watch YouTube videos together.'
where id = 'watch-together' and name = 'watch-together';

-- Nobody sees this channel's chat any more, so nobody can write there.
create or replace function public.chat_no_lobby_talk()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.channel = 'watch-together' and new.author_id is not null then raise exception 'bad channel' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function public.chat_no_lobby_talk() from public, anon, authenticated;
drop trigger if exists chat_no_lobby_talk on public.chat_messages;
create trigger chat_no_lobby_talk before insert on public.chat_messages for each row execute function public.chat_no_lobby_talk();

create or replace function public.watch_knows(p_room text)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p_room = 'main' then public.watch_open()
    else exists (select 1 from public.watch_members m where m.room_id = p_room and m.user_id = auth.uid() and m.status in ('invited', 'joined'))
      or (public.watch_open() and exists (select 1 from public.watch_room r where r.id = p_room and not public.dm_blocked(auth.uid(), r.owner_id))) end;
$$;

-- How many people are in each room.
create or replace function public.watch_counts()
returns table (room_id text, people integer) language sql stable security definer set search_path = public as $$
  select r.id, (select count(*)::integer from public.watch_members m where m.room_id = r.id and m.status = 'joined')
  from public.watch_room r where r.id <> 'main' and public.watch_knows(r.id) order by r.created_at desc limit 50;
$$;

-- Everyone sees the names, so a moderator can close any room. They still can't look inside a locked one.
create or replace function public.watch_close(p_room text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.watch_room; v_name text;
begin
  if auth.uid() is null or not public.chat_can_moderate() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.watch_room where id = p_room and id <> 'main' returning * into r;
  if r.id is null then raise exception 'no room' using errcode = 'P0001'; end if;
  select i.name into v_name from public.chat_identity(r.owner_id) i;
  perform public.log_admin('watch_close', r.owner_id, v_name);
end $$;
