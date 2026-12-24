-- The Market of The Dock. Members earn mimos by writing in the chat, with a limit for each day, and buy
-- frames, cards and banners with them. Mimos are only for The Dock: they cost nothing and cannot be sold or sent.
-- Nobody reads or writes these tables directly: everything goes through the functions below.

create table if not exists public.dock_items (
  -- Without a picture the drawing with this name in lib/marketArt.ts or lib/marketScenes.ts is used.
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  kind text not null check (kind in ('frame', 'card', 'banner')),
  name text not null check (char_length(name) between 1 and 30),
  price integer not null check (price between 0 and 100000),
  image text check (image ~ '^[a-z0-9-]{3,60}\.(png|webp|gif|jpg)$'),
  dark boolean not null default false,
  on_sale boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.dock_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mimos integer not null default 0 check (mimos >= 0),
  day date not null default current_date,
  today integer not null default 0,
  last_at timestamptz,
  last_text text
);
create table if not exists public.dock_owned (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null references public.dock_items(id),
  paid integer not null,
  bought_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index if not exists dock_owned_item on public.dock_owned (item_id);
create table if not exists public.dock_looks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  frame text references public.dock_items(id),
  card text references public.dock_items(id),
  banner text references public.dock_items(id)
);
alter table public.dock_items enable row level security;
alter table public.dock_wallets enable row level security;
alter table public.dock_owned enable row level security;
alter table public.dock_looks enable row level security;
revoke all on public.dock_items, public.dock_wallets, public.dock_owned, public.dock_looks from public, anon, authenticated;

insert into public.dock_items (id, kind, name, price) values
  ('frame-flowers', 'frame', 'Flower ring', 120),
  ('frame-frog', 'frame', 'Little frog', 180),
  ('frame-cat', 'frame', 'Cat ears', 180),
  ('frame-snow', 'frame', 'Snowy', 240),
  ('frame-flame', 'frame', 'On fire', 360),
  ('frame-crown', 'frame', 'Golden crown', 600),
  ('card-mint', 'card', 'Mint', 150),
  ('card-peach', 'card', 'Peach', 150),
  ('card-grape', 'card', 'Grape', 150),
  ('card-sea', 'card', 'Deep sea', 300),
  ('card-night', 'card', 'Starry night', 400),
  ('banner-candy', 'banner', 'Candy land', 250),
  ('banner-bamboo', 'banner', 'Bamboo forest', 250),
  ('banner-ship', 'banner', 'Pirate ship', 350),
  ('banner-volcano', 'banner', 'Volcano', 450)
on conflict (id) do nothing;

-- How many mimos one message gives, and the most for one day.
create or replace function public.dock_money(out per integer, out cap integer)
language sql stable security definer set search_path = public as $$
  select coalesce((v ->> 'per')::int, 2), coalesce((v ->> 'cap')::int, 60)
  from (select (select value from public.app_flags where key = 'dock_money') as v) x;
$$;
create or replace function public.dock_today() returns date language sql stable as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

-- A message earns when it has real letters, is not the same as the one before and comes at least 20 seconds after it.
create or replace function public.dock_earn() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m record;
  v_text text;
begin
  if new.author_id is null or new.embed is not null then return null; end if;
  v_text := lower(regexp_replace(regexp_replace(new.body, '(https?://\S+|:[a-z0-9-]+:|@\S+)', ' ', 'gi'), '[^[:alpha:]]', '', 'g'));
  if char_length(v_text) < 3 then return null; end if;
  v_text := md5(v_text);
  select * into m from public.dock_money();
  insert into public.dock_wallets as w (user_id, mimos, day, today, last_at, last_text)
  values (new.author_id, least(m.per, m.cap), public.dock_today(), least(m.per, m.cap), now(), v_text)
  on conflict (user_id) do update set
    mimos = w.mimos + greatest(0, least(m.per, m.cap - case when w.day = excluded.day then w.today else 0 end)),
    today = case when w.day = excluded.day then w.today else 0 end
      + greatest(0, least(m.per, m.cap - case when w.day = excluded.day then w.today else 0 end)),
    day = excluded.day, last_at = now(), last_text = v_text
  where w.last_at is null or (w.last_at < now() - interval '20 seconds' and w.last_text is distinct from v_text);
  return null;
exception when others then
  -- A problem with mimos never stops a message.
  return null;
end $$;
drop trigger if exists dock_earn on public.chat_messages;
create trigger dock_earn after insert on public.chat_messages for each row execute function public.dock_earn();

create or replace function public.dock_item_json(i public.dock_items) returns jsonb language sql immutable as $$
  select jsonb_build_object('id', i.id, 'kind', i.kind, 'name', i.name, 'price', i.price, 'image', i.image, 'dark', i.dark, 'on_sale', i.on_sale);
$$;

-- How every member looks: the free banner they chose, and what they wear from the Market. One request for the whole page.
create or replace function public.dock_looks_all() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'pictures', coalesce((select jsonb_object_agg(user_id, picture) from public.dock_banners), '{}'),
    'looks', coalesce((select jsonb_object_agg(user_id, jsonb_strip_nulls(jsonb_build_object('frame', frame, 'card', card, 'banner', banner)))
      from public.dock_looks where frame is not null or card is not null or banner is not null), '{}'),
    'items', coalesce((select jsonb_agg(public.dock_item_json(i)) from public.dock_items i
      where exists (select 1 from public.dock_looks l where i.id in (l.frame, l.card, l.banner))), '[]'));
end $$;

create or replace function public.dock_market() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  m record;
  w public.dock_wallets;
begin
  if uid is null or not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into m from public.dock_money();
  select * into w from public.dock_wallets where user_id = uid;
  return jsonb_build_object(
    'mimos', coalesce(w.mimos, 0),
    'today', case when w.day = public.dock_today() then w.today else 0 end,
    'per', m.per, 'cap', m.cap,
    'owned', coalesce((select jsonb_agg(item_id) from public.dock_owned where user_id = uid), '[]'),
    'items', coalesce((select jsonb_agg(public.dock_item_json(i)
        || case when public.is_developer() then jsonb_build_object('sold', (select count(*) from public.dock_owned o where o.item_id = i.id)) else '{}' end
        order by i.price, i.name)
      from public.dock_items i
      where i.on_sale or public.is_developer() or exists (select 1 from public.dock_owned o where o.user_id = uid and o.item_id = i.id)), '[]'));
end $$;

create or replace function public.dock_buy(p_item text, p_price integer) returns integer
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  i public.dock_items;
  v integer;
begin
  if uid is null or not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into i from public.dock_items where id = p_item and on_sale for share;
  if i.id is null then raise exception 'not for sale' using errcode = 'P0001'; end if;
  -- The member pays the price they saw, never another one.
  if i.price <> p_price then raise exception 'new price' using errcode = 'P0001'; end if;
  insert into public.dock_wallets (user_id) values (uid) on conflict (user_id) do nothing;
  -- The wallet is locked first, so two presses at once buy it only once.
  select mimos into v from public.dock_wallets where user_id = uid for update;
  if exists (select 1 from public.dock_owned where user_id = uid and item_id = i.id) then return v; end if;
  if v < i.price then raise exception 'not enough mimos' using errcode = 'P0001'; end if;
  insert into public.dock_owned (user_id, item_id, paid) values (uid, i.id, i.price);
  update public.dock_wallets set mimos = mimos - i.price where user_id = uid returning mimos into v;
  return v;
end $$;

create or replace function public.dock_wear(p_kind text, p_item text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('frame', 'card', 'banner') then raise exception 'wrong kind' using errcode = 'P0001'; end if;
  if p_item is not null and not exists (select 1 from public.dock_owned o join public.dock_items i on i.id = o.item_id where o.user_id = uid and i.id = p_item and i.kind = p_kind) then
    raise exception 'not yours' using errcode = 'P0001';
  end if;
  insert into public.dock_looks as l (user_id, frame, card, banner)
  values (uid, case when p_kind = 'frame' then p_item end, case when p_kind = 'card' then p_item end, case when p_kind = 'banner' then p_item end)
  on conflict (user_id) do update set
    frame = case when p_kind = 'frame' then p_item else l.frame end,
    card = case when p_kind = 'card' then p_item else l.card end,
    banner = case when p_kind = 'banner' then p_item else l.banner end;
end $$;

-- A free banner takes the place of one from the Market.
create or replace function public.dock_banner_save(p_picture text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.dock_banners (user_id, picture) values (uid, p_picture) on conflict (user_id) do update set picture = excluded.picture;
  update public.dock_looks set banner = null where user_id = uid and banner is not null;
end $$;

-- For the developer: a new item, or a change. What the kind and the picture are never changes later.
create or replace function public.dock_item_save(p_id text, p_kind text, p_name text, p_price integer, p_image text, p_dark boolean, p_on_sale boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from public.dock_items where id = p_id) then
    update public.dock_items set name = btrim(p_name), price = p_price, dark = p_dark, on_sale = p_on_sale where id = p_id;
  else
    if p_image is null then raise exception 'no picture' using errcode = 'P0001'; end if;
    insert into public.dock_items (id, kind, name, price, image, dark, on_sale) values (p_id, p_kind, btrim(p_name), p_price, p_image, p_dark, p_on_sale);
  end if;
  perform public.log_admin('settings', null, 'market item: ' || btrim(p_name));
end $$;
-- An item somebody owns is never deleted; it can only leave the Market.
create or replace function public.dock_item_drop(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from public.dock_owned where item_id = p_id) then raise exception 'somebody owns it' using errcode = 'P0001'; end if;
  delete from public.dock_items where id = p_id and image is not null returning name into v;
  if v is not null then perform public.log_admin('settings', null, 'market item deleted: ' || v); end if;
end $$;
create or replace function public.dock_money_save(p_per integer, p_cap integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_developer() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_per is null or p_cap is null or p_per not between 0 and 100 or p_cap not between 0 and 10000 then raise exception 'wrong number' using errcode = 'P0001'; end if;
  insert into public.app_flags (key, value) values ('dock_money', jsonb_build_object('per', p_per, 'cap', p_cap))
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public.log_admin('settings', null, 'mimos');
end $$;

revoke all on function public.dock_money(), public.dock_today(), public.dock_earn(), public.dock_item_json(public.dock_items) from public, anon, authenticated;
revoke all on function public.dock_looks_all(), public.dock_market(), public.dock_buy(text, integer), public.dock_wear(text, text), public.dock_banner_save(text),
  public.dock_item_save(text, text, text, integer, text, boolean, boolean), public.dock_item_drop(text), public.dock_money_save(integer, integer) from public, anon, authenticated;
grant execute on function public.dock_looks_all(), public.dock_market(), public.dock_buy(text, integer), public.dock_wear(text, text), public.dock_banner_save(text),
  public.dock_item_save(text, text, text, integer, text, boolean, boolean), public.dock_item_drop(text), public.dock_money_save(integer, integer) to authenticated;

-- The pictures the developer adds. Everyone may see them; only the developer puts them there or takes them away.
do $$ begin
  if to_regclass('storage.buckets') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('market', 'market', true, 2097152, array['image/png', 'image/webp', 'image/gif', 'image/jpeg']) on conflict (id) do nothing;
  drop policy if exists "developer adds market pictures" on storage.objects;
  create policy "developer adds market pictures" on storage.objects for insert to authenticated with check (bucket_id = 'market' and (select public.is_developer()));
  drop policy if exists "developer sees market pictures" on storage.objects;
  create policy "developer sees market pictures" on storage.objects for select to authenticated using (bucket_id = 'market' and (select public.is_developer()));
  drop policy if exists "developer deletes market pictures" on storage.objects;
  create policy "developer deletes market pictures" on storage.objects for delete to authenticated using (bucket_id = 'market' and (select public.is_developer()));
end $$;
