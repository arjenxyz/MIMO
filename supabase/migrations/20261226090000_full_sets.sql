-- Full sets: a frame, a card and a banner with one picture, sold together for one price.
-- The drawings are in lib/marketSets.ts and lib/marketFrames.ts.
alter table public.dock_items add column if not exists parts text[];
alter table public.dock_items drop constraint if exists dock_items_kind_check;
alter table public.dock_items add constraint dock_items_kind_check check (kind in ('frame', 'card', 'banner', 'set'));
alter table public.dock_items drop constraint if exists dock_items_parts_check;
alter table public.dock_items add constraint dock_items_parts_check check ((kind = 'set') = (parts is not null) and (parts is null or cardinality(parts) = 3));

create or replace function public.dock_item_json(i public.dock_items) returns jsonb language sql immutable as $$
  select jsonb_build_object('id', i.id, 'kind', i.kind, 'name', i.name, 'price', i.price, 'image', i.image, 'dark', i.dark, 'on_sale', i.on_sale)
    || case when i.parts is null then '{}' else jsonb_build_object('parts', i.parts) end;
$$;

-- The pieces of a set are sent with it, so the page can show them. They are not on sale alone.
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
      where i.on_sale or public.is_developer() or exists (select 1 from public.dock_owned o where o.user_id = uid and o.item_id = i.id)
        or exists (select 1 from public.dock_items s where s.kind = 'set' and s.on_sale and i.id = any (s.parts))), '[]'));
end $$;

-- Who gets a set gets its pieces too, in the same moment.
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
  if i.kind = 'set' then
    insert into public.dock_owned (user_id, item_id, paid) select uid, x, 0 from unnest(i.parts) x on conflict do nothing;
  end if;
  update public.dock_wallets set mimos = mimos - i.price where user_id = uid returning mimos into v;
  return v;
end $$;

-- 'set' puts on all three pieces at once; without an item it takes everything off.
create or replace function public.dock_wear(p_kind text, p_item text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  f text;
  c text;
  b text;
begin
  if uid is null or not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('frame', 'card', 'banner', 'set') then raise exception 'wrong kind' using errcode = 'P0001'; end if;
  if p_item is not null and not exists (select 1 from public.dock_owned o join public.dock_items i on i.id = o.item_id where o.user_id = uid and i.id = p_item and i.kind = p_kind) then
    raise exception 'not yours' using errcode = 'P0001';
  end if;
  select max(x.id) filter (where x.kind = 'frame'), max(x.id) filter (where x.kind = 'card'), max(x.id) filter (where x.kind = 'banner') into f, c, b
    from public.dock_items i join public.dock_items x on x.id = i.id or x.id = any (i.parts) where i.id = p_item;
  insert into public.dock_looks as l (user_id, frame, card, banner) values (uid, f, c, b)
  on conflict (user_id) do update set
    frame = case when p_kind in ('frame', 'set') then f else l.frame end,
    card = case when p_kind in ('card', 'set') then c else l.card end,
    banner = case when p_kind in ('banner', 'set') then b else l.banner end;
end $$;

insert into public.dock_items (id, kind, name, price, on_sale, parts) values
  ('frame-set-ocean', 'frame', 'Deep ocean frame', 800, false, null),
  ('card-set-ocean', 'card', 'Deep ocean card', 1200, false, null),
  ('banner-set-ocean', 'banner', 'Deep ocean banner', 800, false, null),
  ('set-ocean', 'set', 'Deep ocean', 2400, true, array['frame-set-ocean', 'card-set-ocean', 'banner-set-ocean']),
  ('frame-set-sakura', 'frame', 'Cherry garden frame', 800, false, null),
  ('card-set-sakura', 'card', 'Cherry garden card', 1200, false, null),
  ('banner-set-sakura', 'banner', 'Cherry garden banner', 800, false, null),
  ('set-sakura', 'set', 'Cherry garden', 2400, true, array['frame-set-sakura', 'card-set-sakura', 'banner-set-sakura']),
  ('frame-set-candy', 'frame', 'Candy land frame', 850, false, null),
  ('card-set-candy', 'card', 'Candy land card', 1300, false, null),
  ('banner-set-candy', 'banner', 'Candy land banner', 850, false, null),
  ('set-candy', 'set', 'Candy land', 2600, true, array['frame-set-candy', 'card-set-candy', 'banner-set-candy']),
  ('frame-set-forest', 'frame', 'Fairy forest frame', 850, false, null),
  ('card-set-forest', 'card', 'Fairy forest card', 1300, false, null),
  ('banner-set-forest', 'banner', 'Fairy forest banner', 850, false, null),
  ('set-forest', 'set', 'Fairy forest', 2600, true, array['frame-set-forest', 'card-set-forest', 'banner-set-forest']),
  ('frame-set-ice', 'frame', 'Ice palace frame', 900, false, null),
  ('card-set-ice', 'card', 'Ice palace card', 1400, false, null),
  ('banner-set-ice', 'banner', 'Ice palace banner', 900, false, null),
  ('set-ice', 'set', 'Ice palace', 2800, true, array['frame-set-ice', 'card-set-ice', 'banner-set-ice']),
  ('frame-set-city', 'frame', 'Neon city frame', 1000, false, null),
  ('card-set-city', 'card', 'Neon city card', 1500, false, null),
  ('banner-set-city', 'banner', 'Neon city banner', 1000, false, null),
  ('set-city', 'set', 'Neon city', 3000, true, array['frame-set-city', 'card-set-city', 'banner-set-city']),
  ('frame-set-castle', 'frame', 'Dragon castle frame', 1050, false, null),
  ('card-set-castle', 'card', 'Dragon castle card', 1600, false, null),
  ('banner-set-castle', 'banner', 'Dragon castle banner', 1050, false, null),
  ('set-castle', 'set', 'Dragon castle', 3200, true, array['frame-set-castle', 'card-set-castle', 'banner-set-castle']),
  ('frame-set-galaxy', 'frame', 'Galaxy frame', 1150, false, null),
  ('card-set-galaxy', 'card', 'Galaxy card', 1750, false, null),
  ('banner-set-galaxy', 'banner', 'Galaxy banner', 1150, false, null),
  ('set-galaxy', 'set', 'Galaxy', 3500, true, array['frame-set-galaxy', 'card-set-galaxy', 'banner-set-galaxy'])
on conflict (id) do nothing;
