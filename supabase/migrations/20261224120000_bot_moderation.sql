-- The MIMO bot looks after the chat: bad words, spam and advertising are stopped before they are sent.
-- 1. A new word check: whole words and their forms, not pieces. ("okuyarak", "sık sık" and "Nigeria" were stopped before.)
-- 2. Spam: the same message again, floods, many links or names, and invite links to other groups.
-- 3. Blocked messages count for 24 hours: the 3rd and 4th give 10 minutes without writing, the 5th and 6th an hour, then a day.
-- The text of a blocked message is never kept: only who, why and when.

create table if not exists public.bot_rules (
  id boolean primary key default true check (id),
  spam_on boolean not null default true,
  links_on boolean not null default true,
  mute_on boolean not null default true,
  -- Folded words. "word*" also stops longer forms.
  blocked text[] not null default '{}',
  allowed text[] not null default '{}'
);
insert into public.bot_rules (id) values (true) on conflict do nothing;
alter table public.bot_rules enable row level security;
drop policy if exists "developer reads the bot rules" on public.bot_rules;
create policy "developer reads the bot rules" on public.bot_rules for select to authenticated using (public.is_developer());
revoke all on public.bot_rules from anon, authenticated;
grant select on public.bot_rules to authenticated;

create table if not exists public.bot_strikes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (reason in ('words', 'repeat', 'flood', 'links', 'names', 'advert')),
  at timestamptz not null default now()
);
create index if not exists bot_strikes_user on public.bot_strikes (user_id, at desc);
alter table public.bot_strikes enable row level security;
drop policy if exists "moderators read strikes" on public.bot_strikes;
create policy "moderators read strikes" on public.bot_strikes for select to authenticated using (public.chat_can_moderate());
revoke all on public.bot_strikes from anon, authenticated;
grant select on public.bot_strikes to authenticated;

-- Small letters without marks: "Şık" -> "sık". The dotless ı stays, because "sık" (often) is a normal word.
create or replace function public.bot_fold(p text)
returns text language sql immutable set search_path = public as $$
  select translate(
    regexp_replace(
      regexp_replace(lower(replace(normalize(left(coalesce(p, ''), 8000), NFKD), 'İ', 'i')), U&'[\0300-\036F\00AD\200B-\200F\2060\FEFF]', '', 'g'),
      'https?://([^/[:space:]]+)[^[:space:]]*', '\1', 'g'),
    'асеорхуікт', 'aceopxyikt')
$$;

create or replace function public.bot_words_bad(p text, p_blocked text[], p_allowed text[])
returns boolean language plpgsql immutable set search_path = public as $$
declare
  v_nice text := translate(lower(normalize(left(coalesce(p, ''), 8000), NFKC)), 'İ', 'i');
  v text := public.bot_fold(p);
  v_plain text;
  v_raw text;
  v_tok text;
  v_one text;
  v_letters text := '';
  w text;
begin
  -- These need their Turkish letters: "got", "oc" and "pic" are fine.
  if (' ' || v_nice || ' ') ~ '[^a-zçğıöşü](göt(ü|ün|üm|üne|üme|e|ler|leri|lek|veren)?|oç|piç(ler|in|i|lik)?)[^a-zçğıöşü]' then
    if not ('got' = any (p_allowed)) then return true; end if;
  end if;
  -- Hidden letters: f*ck, sh#t.
  if v ~ '(^|[^a-z])(f[*#]+c*k|fu[*#]+k|sh[*#]+t|b[*#]+tch|c[*#]+nt|s[*#]+kt[iı]r|or[*#]+spu)' then return true; end if;
  -- Numbers alone are numbers, not letters.
  v := regexp_replace(' ' || v || ' ', '([^a-zı0-9])[0-9]+(?=[^a-zı0-9])', '\1 ', 'g');
  -- An i inside a word (sh!t), but an end sign after it.
  v := regexp_replace(v, '[!|+]+(?=[^a-zı0-9])', ' ', 'g');
  v := translate(v, '0134578@$!|+', 'oieastbasiit');
  -- Normal phrases with a word from the list.
  v := regexp_replace(v, '(^|[^a-z])(sik sik|moby dick|cum laude)(?=[^a-z]|$)', '\1 ', 'g');
  v_plain := ' ' || btrim(regexp_replace(translate(v, 'ı', 'i'), '[^a-z]+', ' ', 'g')) || ' ';
  if v_plain ~ ' amina ?(ko[yid]|k |q )' then return true; end if;
  foreach w in array p_blocked loop
    if position(' ' in w) > 0 and position(' ' || rtrim(w, '*') || case when right(w, 1) = '*' then '' else ' ' end in v_plain) > 0 then return true; end if;
  end loop;

  foreach v_raw in array regexp_split_to_array(v, '[^a-zı]+') loop
    if v_raw = '' then continue; end if;
    v_tok := translate(v_raw, 'ı', 'i');
    v_one := regexp_replace(v_tok, '(.)\1+', '\1', 'g');
    if v_tok = any (p_allowed) then v_letters := ''; continue; end if;
    if exists (select 1 from unnest(p_blocked) b where b = v_tok or b = v_one or (right(b, 1) = '*' and starts_with(v_tok, rtrim(b, '*')))) then return true; end if;
    if v_tok ~ '^(as{2,}|n+i+g{2,}(a+|e+r+)[a-z]?s?|fag{1,}(ot)?s?)$' and v_tok not in ('fagot', 'fagots') then return true; end if;
    -- "sık", "sıkıldım" and "şık" are normal words; the rude ones have a dotted i.
    if v_raw !~ 's+ı+k' and v_one ~ '^sik(im|ime|imi|imin|ik|ikler|is|isme.*|tir.*|tig.*|tim|er.*|ey.*|iy.*|ec.*|ic[ae].*|sok.*|ler)?$' then return true; end if;
    if v_one ~ '(orospu|orosbu|sikeyim|sikerim|sikiyim|pezevenk|gerizekal|aminako|fuck|dalyarak)' then return true; end if;
    if v_one ~ '^(yarak|amcik|amcig|gavat|kahpe|yavsak|yavsag|serefsiz|surtuk|fahise|kaltak|gotveren|gotlek|ibne|kancik|bitch|whore|porn|cocksuck|dickhead|motherfuc)' then return true; end if;
    if v_one ~ '^(amk|amq|aq|sktr|siktr|pust|pustlar|godos|tasak(li|lar.*)?|tasag(i|im|ini|imi).*|anani|ananin|ananizi|salak(lar|sin)?|aptal(lar|sin)?|boktan|(bul|dip|horse)?shit(s|y|ier|head|ing)?|cunts?|pus(y|ies)|a(s|rse)holes?|(dumb|jack)as|bastards?|sluts?|sluty|retard(s|ed)?|dildos?|dicks?|cocks?|tits|cum|rape|sexy|nazi|penis|vagina|kys)$'
       then return true; end if;
    -- "f u c k": single letters in a row are read together.
    if char_length(v_one) = 1 then
      v_letters := v_letters || v_one;
      if v_letters ~ '(amk|amina|siktir|orospu|yarak|fuck|shit|bitch|cunt)' then return true; end if;
    else
      v_letters := '';
    end if;
  end loop;
  return false;
end $$;

-- Every text in the community goes through here: messages, polls, corrections, room names.
create or replace function public.chat_text_bad(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.bot_words_bad(p, coalesce((select blocked from public.bot_rules), '{}'), coalesce((select allowed from public.bot_rules), '{}'))
$$;

-- What makes a single text spam, or null.
create or replace function public.bot_spam(p text, p_links boolean)
returns text language plpgsql immutable set search_path = public as $$
declare
  v text := lower(coalesce(p, ''));
  v_words text[];
begin
  if p_links then
    if v ~ '(discord\.gg|discord(app)?\.com/invite|(^|[^a-z0-9])t\.me/|telegram\.me/|chat\.whatsapp\.com|whatsapp\.com/channel)' then return 'advert'; end if;
    if (select count(*) from regexp_matches(v, 'https?://', 'g')) > 3 then return 'links'; end if;
  end if;
  if (select count(*) from regexp_matches(v, '(^|[[:space:]])@[^[:space:]]', 'g')) > 5 then return 'names'; end if;
  -- One sign 20 times, a pile of marks on letters, or a word again and again. Lines like ----- are fine.
  if v ~ '([^[:space:]_=.*~-])\1{19,}' or v ~ U&'[\0300-\036F]{4,}' or char_length(v) - char_length(regexp_replace(v, '\n', '', 'g')) > 40 then return 'flood'; end if;
  v_words := array(select x from regexp_split_to_table(v, '[[:space:]]+') x where x <> '');
  if cardinality(v_words) >= 12 and (select count(distinct x) from unnest(v_words) x) * 5 <= cardinality(v_words) then return 'flood'; end if;
  return null;
end $$;

-- The same text, whatever its capitals, spaces and signs.
create or replace function public.bot_same(p text)
returns text language sql immutable set search_path = public as $$
  select regexp_replace(lower(coalesce(p, '')), '[[:space:][:punct:]]+', '', 'g')
$$;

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
  if tg_op = 'INSERT' and tg_table_name = 'chat_messages' and coalesce(r.spam_on, true) and (new.embed ->> 'kind') is distinct from 'correction' then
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
drop trigger if exists bot_watch on public.chat_messages;
create trigger bot_watch before insert or update of body on public.chat_messages for each row execute function public.bot_watch();
drop trigger if exists bot_watch on public.watch_messages;
create trigger bot_watch before insert on public.watch_messages for each row execute function public.bot_watch();

-- Counts a blocked message and says what comes next.
create or replace function public.bot_strike(p_user uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  v_n int;
  v_min int;
  v_until timestamptz;
  v_safe boolean := public.chat_can_moderate() or not coalesce((select mute_on from public.bot_rules), true);
begin
  perform pg_advisory_xact_lock(hashtext('bot_strike'), hashtext(p_user::text));
  delete from public.bot_strikes where at < now() - interval '24 hours';
  insert into public.bot_strikes (user_id, reason) values (p_user, p_reason);
  -- Sending something twice by mistake happens: the first one is free.
  select count(*) filter (where reason <> 'repeat') + greatest(count(*) filter (where reason = 'repeat') - 1, 0) into v_n
  from public.bot_strikes where user_id = p_user;
  if not v_safe and v_n >= 3 and not (p_reason = 'repeat' and (select count(*) from public.bot_strikes where user_id = p_user and reason = 'repeat') = 1) then
    v_min := case when v_n >= 7 then 1440 when v_n >= 5 then 60 else 10 end;
    v_until := now() + make_interval(mins => v_min);
    insert into public.chat_timeouts (user_id, until, reason) values (p_user, v_until, 'MIMO bot: ' || p_reason)
    on conflict (user_id) do update set until = greatest(chat_timeouts.until, excluded.until), reason = excluded.reason, created_at = now();
    insert into public.admin_actions (action, target_id, target_name, target_pattern, done_by_email)
    select 'mute', p_user, i.name, v_min || ' minutes, ' || p_reason, 'mimo bot' from public.chat_identity(p_user) i;
  end if;
  return jsonb_build_object('blocked', p_reason, 'count', v_n, 'warns', not v_safe, 'until', v_until);
end $$;

-- Writing in a channel. A message the bot stops gives an answer, not an error, so that it can be counted.
create or replace function public.chat_say(p_kind text, p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.chat_writer();
  v_id bigint;
  v_why text;
begin
  begin
    if p_kind = 'post' then
      v_id := public.chat_post(p ->> 'channel', p ->> 'body', (p ->> 'reply_to')::bigint, (p ->> 'thread_root')::bigint,
        array(select x::uuid from jsonb_array_elements_text(case when jsonb_typeof(p -> 'mentions') = 'array' then p -> 'mentions' else '[]'::jsonb end) x));
    elsif p_kind = 'edit' then
      v_id := (p ->> 'id')::bigint;
      perform public.chat_edit(v_id, p ->> 'body');
    elsif p_kind = 'correct' then
      v_id := public.chat_correct((p ->> 'id')::bigint, p ->> 'body', coalesce(p ->> 'note', ''));
    elsif p_kind = 'poll' then
      v_id := public.chat_poll(p ->> 'channel', p ->> 'question',
        array(select x from jsonb_array_elements_text(case when jsonb_typeof(p -> 'options') = 'array' then p -> 'options' else '[]'::jsonb end) x),
        coalesce((p ->> 'multi')::boolean, false), coalesce((p ->> 'hours')::int, 24));
    else
      raise exception 'bad kind' using errcode = '22023';
    end if;
    return jsonb_build_object('id', v_id);
  exception when sqlstate 'P0001' then
    v_why := case when sqlerrm = 'kind words' then 'words' when sqlerrm like 'spam %' then substr(sqlerrm, 6) end;
    if v_why is null then raise; end if;
  end;
  return public.bot_strike(uid, v_why);
end $$;

create or replace function public.bot_rules_save(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_blocked text[]; v_allowed text[];
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(array_agg(distinct x), '{}') into v_blocked from (
    select btrim(regexp_replace(translate(public.bot_fold(t), 'ı', 'i'), '[^a-z*]+', ' ', 'g')) x from jsonb_array_elements_text(coalesce(p -> 'blocked', '[]')) t) s
  where char_length(replace(x, '*', '')) between 2 and 40 and x ~ '^[a-z ]+\*?$';
  select coalesce(array_agg(distinct x), '{}') into v_allowed from (
    select regexp_replace(translate(public.bot_fold(t), 'ı', 'i'), '[^a-z]+', '', 'g') x from jsonb_array_elements_text(coalesce(p -> 'allowed', '[]')) t) s
  where char_length(x) between 2 and 40;
  if cardinality(v_blocked) > 200 or cardinality(v_allowed) > 200 then raise exception 'length' using errcode = 'P0001'; end if;
  update public.bot_rules set spam_on = coalesce((p ->> 'spam_on')::boolean, true), links_on = coalesce((p ->> 'links_on')::boolean, true),
    mute_on = coalesce((p ->> 'mute_on')::boolean, true), blocked = v_blocked, allowed = v_allowed where id;
  perform public.log_admin('settings', null, 'bot moderation');
end $$;

-- The developer can try a text; nothing is sent or counted.
create or replace function public.bot_try(p text)
returns text language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  return case when public.chat_text_bad(p) then 'words' else public.bot_spam(p, true) end;
end $$;

revoke all on function public.bot_fold(text), public.bot_words_bad(text, text[], text[]), public.bot_spam(text, boolean), public.bot_same(text), public.bot_watch(),
  public.bot_strike(uuid, text), public.chat_say(text, jsonb), public.bot_rules_save(jsonb), public.bot_try(text) from public, anon, authenticated;
grant execute on function public.chat_say(text, jsonb), public.bot_rules_save(jsonb), public.bot_try(text) to authenticated;

-- Blocked-message counts go after 24 hours, also when nobody writes.
select cron.schedule('mimo-prune-strikes', '23 * * * *', $$delete from public.bot_strikes where at < now() - interval '24 hours'$$);
