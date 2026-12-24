-- Twenty more frames that move; the drawings are in lib/marketFrames.ts.
insert into public.dock_items (id, kind, name, price) values
  ('frame-donut', 'frame', 'Donut', 220),
  ('frame-bunny', 'frame', 'Bunny', 240),
  ('frame-panda', 'frame', 'Panda', 240),
  ('frame-autumn', 'frame', 'Autumn leaves', 280),
  ('frame-pizza', 'frame', 'Pizza', 280),
  ('frame-gems', 'frame', 'Gems', 320),
  ('frame-honey', 'frame', 'Honey', 320),
  ('frame-music', 'frame', 'Music', 360),
  ('frame-robot', 'frame', 'Robot', 380),
  ('frame-devil', 'frame', 'Little devil', 400),
  ('frame-wings', 'frame', 'Angel wings', 400),
  ('frame-neon', 'frame', 'Neon', 440),
  ('frame-ghosts', 'frame', 'Ghosts', 460),
  ('frame-shark', 'frame', 'Shark bay', 480),
  ('frame-dinos', 'frame', 'Dino run', 500),
  ('frame-cars', 'frame', 'Race cars', 520),
  ('frame-snake', 'frame', 'Hungry snake', 540),
  ('frame-train', 'frame', 'Little train', 580),
  ('frame-aurora', 'frame', 'Northern lights', 620),
  ('frame-planets', 'frame', 'Planets', 700)
on conflict (id) do nothing;
