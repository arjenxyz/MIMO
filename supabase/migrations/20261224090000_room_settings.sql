-- The room admin can change the name, the lock and who has the controls after making the room.
-- The chat says so when the lock changes, because it changes who can read along.
create or replace function public.watch_settings(p_room text, p_name text, p_open boolean, p_shared boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.chat_writer();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  was boolean;
begin
  select open into was from public.watch_room where id = p_room and id <> 'main' and owner_id = uid for update;
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(v_name) not between 2 and 40 then raise exception 'room name' using errcode = 'P0001'; end if;
  if public.chat_text_bad(v_name) then raise exception 'kind words' using errcode = 'P0001'; end if;
  update public.watch_room set name = v_name, open = coalesce(p_open, open), shared = coalesce(p_shared, shared) where id = p_room;
  if p_open is not null and p_open <> was then
    insert into public.watch_messages (room_id, author_id, author_name, body)
    values (p_room, null, 'MIMO', case when p_open then 'The room is open now. Every member can come in.' else 'The room is locked now. New people need the code.' end);
  end if;
end $$;
revoke all on function public.watch_settings(text, text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.watch_settings(text, text, boolean, boolean) to authenticated;
