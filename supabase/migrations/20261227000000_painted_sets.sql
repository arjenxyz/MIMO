-- Four sets that are painted, not drawn in pixels. Their pictures are in public/market, how they move is in lib/painted.ts.
insert into public.dock_items (id, kind, name, price, on_sale, parts) values
  ('frame-art-sky', 'frame', 'Above the clouds frame', 1200, false, null),
  ('card-art-sky', 'card', 'Above the clouds card', 1800, false, null),
  ('banner-art-sky', 'banner', 'Above the clouds banner', 1200, false, null),
  ('set-art-sky', 'set', 'Above the clouds', 3600, true, array['frame-art-sky', 'card-art-sky', 'banner-art-sky']),
  ('frame-art-aurora', 'frame', 'Polar night frame', 1200, false, null),
  ('card-art-aurora', 'card', 'Polar night card', 1800, false, null),
  ('banner-art-aurora', 'banner', 'Polar night banner', 1200, false, null),
  ('set-art-aurora', 'set', 'Polar night', 3600, true, array['frame-art-aurora', 'card-art-aurora', 'banner-art-aurora']),
  ('frame-art-deep', 'frame', 'Glowing sea frame', 1200, false, null),
  ('card-art-deep', 'card', 'Glowing sea card', 1800, false, null),
  ('banner-art-deep', 'banner', 'Glowing sea banner', 1200, false, null),
  ('set-art-deep', 'set', 'Glowing sea', 3600, true, array['frame-art-deep', 'card-art-deep', 'banner-art-deep']),
  ('frame-art-lantern', 'frame', 'Lantern night frame', 1200, false, null),
  ('card-art-lantern', 'card', 'Lantern night card', 1800, false, null),
  ('banner-art-lantern', 'banner', 'Lantern night banner', 1200, false, null),
  ('set-art-lantern', 'set', 'Lantern night', 3600, true, array['frame-art-lantern', 'card-art-lantern', 'banner-art-lantern'])
on conflict (id) do nothing;
