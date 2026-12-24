-- The free banners of "My profile" move to the Market. The hill stays free: it is what everyone has from the start.
insert into public.dock_items (id, kind, name, price) values
  ('banner-dock', 'banner', 'Pier', 250),
  ('banner-beach', 'banner', 'Beach', 250),
  ('banner-rain', 'banner', 'Rainy day', 250),
  ('banner-balloons', 'banner', 'Balloons', 250),
  ('banner-farm', 'banner', 'Farm', 250),
  ('banner-autumn', 'banner', 'Autumn park', 300),
  ('banner-blossom', 'banner', 'Cherry tree', 300),
  ('banner-garden', 'banner', 'Sunflowers', 300),
  ('banner-train', 'banner', 'Train ride', 300),
  ('banner-desert', 'banner', 'Desert', 300),
  ('banner-library', 'banner', 'Library', 300),
  ('banner-snow', 'banner', 'Snowy cabin', 350),
  ('banner-camp', 'banner', 'Campfire', 350),
  ('banner-lighthouse', 'banner', 'Lighthouse', 350),
  ('banner-waterfall', 'banner', 'Waterfall', 350),
  ('banner-sea', 'banner', 'Under the sea', 350),
  ('banner-city', 'banner', 'City at night', 400),
  ('banner-castle', 'banner', 'Castle', 400),
  ('banner-market', 'banner', 'Night market', 400),
  ('banner-space', 'banner', 'On the moon', 450),
  ('banner-lights', 'banner', 'Northern lights', 450)
on conflict (id) do nothing;

-- Who already had one of them keeps it, and goes on wearing it.
insert into public.dock_owned (user_id, item_id, paid)
select b.user_id, 'banner-' || b.picture, 0 from public.dock_banners b where exists (select 1 from public.dock_items i where i.id = 'banner-' || b.picture)
on conflict do nothing;
insert into public.dock_looks as l (user_id, banner)
select b.user_id, 'banner-' || b.picture from public.dock_banners b where exists (select 1 from public.dock_items i where i.id = 'banner-' || b.picture)
on conflict (user_id) do update set banner = coalesce(l.banner, excluded.banner);

-- Nobody chooses a free banner any more. (The table dock_banners stays as it was, but nothing reads it.)
drop function if exists public.dock_banner_save(text);
create or replace function public.dock_looks_all() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.dock_in() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'looks', coalesce((select jsonb_object_agg(user_id, jsonb_strip_nulls(jsonb_build_object('frame', frame, 'card', card, 'banner', banner)))
      from public.dock_looks where frame is not null or card is not null or banner is not null), '{}'),
    'items', coalesce((select jsonb_agg(public.dock_item_json(i)) from public.dock_items i
      where exists (select 1 from public.dock_looks l where i.id in (l.frame, l.card, l.banner))), '[]'));
end $$;
