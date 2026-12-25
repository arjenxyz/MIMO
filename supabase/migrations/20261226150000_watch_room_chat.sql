-- Messages in a watch room could not be sent: the spam check is shared with the channels and read
-- new.embed, a column that only chat_messages has. Read through jsonb, a missing column is just empty.
-- Nothing else in the check changes.
create or replace function public.bot_watch()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  r public.bot_rules;
  v text;
  v_same text;
  v_n int;
begin
  -- The bot's own messages have no writer.
  if new.author_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.body = old.body then return new; end if;
  select * into r from public.bot_rules;
  if not coalesce(r.spam_on, true) and not coalesce(r.links_on, true) then return new; end if;
  v := public.bot_spam(new.body, coalesce(r.links_on, true) and not public.chat_can_moderate());
  if v in ('links', 'advert') or (v is not null and coalesce(r.spam_on, true)) then raise exception 'spam %', v using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' and tg_table_name = 'chat_messages' and coalesce(r.spam_on, true) and (to_jsonb(new) -> 'embed' ->> 'kind') is distinct from 'correction' then
    v_same := public.bot_same(new.body);
    if char_length(v_same) >= 4 then
      select count(*) into v_n from public.chat_messages m
      where m.author_id = new.author_id and m.created_at > now() - interval '10 minutes' and public.bot_same(m.body) = v_same;
      -- A long text once, a short one ("good morning") twice.
      if v_n >= (case when char_length(v_same) >= 25 then 1 else 2 end) then raise exception 'spam repeat' using errcode = 'P0001'; end if;
    end if;
  end if;
  return new;
end $$;
