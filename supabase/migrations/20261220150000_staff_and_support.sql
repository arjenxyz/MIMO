-- Staff hub and support tickets.
-- 1. system_logs: errors and events, written only by the server, read only by the developer.
-- 2. The developer can read the daily database check (app_heartbeat).
-- 3. More admin actions in the shared history.
-- 4. Support tickets: a private conversation between one member and the developer.
-- 5. Ticket replies use the chat notifications.

create table if not exists public.system_logs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  level text not null check (level in ('info', 'warn', 'error')),
  source text not null check (char_length(source) between 1 and 40),
  message text not null check (char_length(message) between 1 and 1000),
  detail jsonb not null default '{}'::jsonb,
  build text
);
create index if not exists system_logs_at_idx on public.system_logs (at desc);
alter table public.system_logs enable row level security;
create policy "developers read system logs" on public.system_logs for select to authenticated using (public.is_developer());
revoke all on public.system_logs from anon, authenticated;
grant select on public.system_logs to authenticated;

create policy "developers read heartbeat" on public.app_heartbeat for select to authenticated using (public.is_developer());
grant select on public.app_heartbeat to authenticated;

alter table public.admin_actions drop constraint if exists admin_actions_action_check;
alter table public.admin_actions add constraint admin_actions_action_check
  check (action = any (array['delete', 'ban', 'unban', 'email_ban', 'email_unban', 'mute', 'unmute', 'pin', 'unpin', 'delete_message', 'close_report', 'ticket_close']));

create or replace function public.log_admin(p_action text, p_target uuid, p_name text)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_actions (action, target_id, target_name, done_by_email)
  values (p_action, p_target, p_name, lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.log_admin(text, uuid, text) from public, anon, authenticated;

create or replace function public.chat_pin(p_id bigint, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v public.chat_messages;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.chat_messages set pinned = p_on where id = p_id returning * into v;
  if v.id is not null then perform public.log_admin(case when p_on then 'pin' else 'unpin' end, v.author_id, v.author_name); end if;
end $$;

create or replace function public.chat_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); v public.chat_messages;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  delete from public.chat_messages where id = p_id and (author_id = uid or public.is_developer()) returning * into v;
  if v.id is null then raise exception 'not yours' using errcode = '42501'; end if;
  if v.author_id <> uid then perform public.log_admin('delete_message', v.author_id, v.author_name); end if;
end $$;

create or replace function public.chat_close_report(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v public.chat_reports;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.chat_reports set status = 'closed', closed_at = now() where id = p_id and status = 'open' returning * into v;
  if v.id is not null then perform public.log_admin('close_report', v.reported_user, v.reported_name); end if;
end $$;

create table if not exists public.support_tickets (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null,
  subject text not null check (char_length(subject) between 1 and 120),
  status text not null default 'open' check (status in ('open', 'closed')),
  last_from text not null default 'user' check (last_from in ('user', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists support_tickets_user_idx on public.support_tickets (user_id, updated_at desc);

create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.support_tickets(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  from_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
create policy "own tickets or developer" on public.support_tickets for select to authenticated using (user_id = auth.uid() or public.is_developer());
create policy "own ticket messages or developer" on public.support_messages for select to authenticated
  using (public.is_developer() or exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid()));
revoke all on public.support_tickets, public.support_messages from anon;
revoke insert, update, delete on public.support_tickets, public.support_messages from authenticated;
grant select on public.support_tickets, public.support_messages to authenticated;

-- Notifications can point at a ticket as well as a chat message.
alter table public.chat_notifications alter column message_id drop not null;
alter table public.chat_notifications add column if not exists ticket_id bigint references public.support_tickets(id) on delete cascade;
alter table public.chat_notifications drop constraint if exists chat_notifications_kind_check;
alter table public.chat_notifications add constraint chat_notifications_kind_check check (kind in ('mention', 'reply', 'ticket'));
alter table public.chat_notifications add constraint chat_notifications_target_check check (message_id is not null or ticket_id is not null);

-- Tell the other side of a ticket: the member, or every developer account.
create or replace function public.ticket_notify(p_ticket public.support_tickets, p_staff boolean, p_actor text)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if p_staff then
    insert into public.chat_notifications (user_id, ticket_id, kind, actor_name) values (p_ticket.user_id, p_ticket.id, 'ticket', p_actor);
  else
    insert into public.chat_notifications (user_id, ticket_id, kind, actor_name)
    select u.id, p_ticket.id, 'ticket', p_actor from auth.users u
    join public.developers d on d.email = lower(coalesce(u.email, ''))
    where u.id <> p_ticket.user_id;
  end if;
end $$;
revoke all on function public.ticket_notify(public.support_tickets, boolean, text) from public, anon, authenticated;

create or replace function public.ticket_open(p_subject text, p_body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_name text;
  t public.support_tickets;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if char_length(v_subject) < 1 or char_length(v_subject) > 120 or char_length(v_body) < 1 or char_length(v_body) > 4000 then
    raise exception 'length' using errcode = 'P0001';
  end if;
  if (select count(*) from public.support_tickets where user_id = uid and status = 'open') >= 3
     or (select count(*) from public.support_tickets where user_id = uid and created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many tickets' using errcode = 'P0001';
  end if;
  select i.name into v_name from public.chat_identity(uid) i;
  insert into public.support_tickets (user_id, user_name, subject) values (uid, coalesce(v_name, 'Member'), v_subject) returning * into t;
  insert into public.support_messages (ticket_id, author_id, author_name, from_staff, body) values (t.id, uid, t.user_name, false, v_body);
  perform public.ticket_notify(t, false, t.user_name);
  return t.id;
end $$;

create or replace function public.ticket_reply(p_id bigint, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  t public.support_tickets;
  staff boolean;
  v_name text;
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  select * into t from public.support_tickets where id = p_id;
  staff := public.is_developer();
  if t.id is null or (t.user_id <> uid and not staff) then raise exception 'not yours' using errcode = '42501'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 4000 then raise exception 'length' using errcode = 'P0001'; end if;
  if (select count(*) from public.support_messages where author_id = uid and created_at > now() - interval '5 minutes') >= 10 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  staff := staff and t.user_id <> uid;
  v_name := case when staff then 'Arjen' else t.user_name end;
  insert into public.support_messages (ticket_id, author_id, author_name, from_staff, body) values (t.id, uid, v_name, staff, v_body);
  update public.support_tickets set updated_at = now(), last_from = case when staff then 'staff' else 'user' end, status = 'open', closed_at = null
  where id = t.id returning * into t;
  perform public.ticket_notify(t, staff, v_name);
end $$;

create or replace function public.ticket_set_status(p_id bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t public.support_tickets; staff boolean := public.is_developer();
begin
  if uid is null then raise exception 'sign in' using errcode = '42501'; end if;
  if p_status not in ('open', 'closed') then raise exception 'bad status' using errcode = 'P0001'; end if;
  select * into t from public.support_tickets where id = p_id;
  if t.id is null or (t.user_id <> uid and not staff) then raise exception 'not yours' using errcode = '42501'; end if;
  update public.support_tickets set status = p_status, closed_at = case when p_status = 'closed' then now() end, updated_at = now() where id = t.id;
  if p_status = 'closed' and staff and t.user_id <> uid then perform public.log_admin('ticket_close', t.user_id, t.user_name); end if;
end $$;

revoke all on function public.ticket_open(text, text), public.ticket_reply(bigint, text), public.ticket_set_status(bigint, text) from public, anon;
grant execute on function public.ticket_open(text, text), public.ticket_reply(bigint, text), public.ticket_set_status(bigint, text) to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.support_tickets; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.support_messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.system_logs; exception when duplicate_object then null; end;
end $$;
