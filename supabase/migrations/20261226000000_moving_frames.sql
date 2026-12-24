-- Eight new frames. All frames move now; the drawings are in lib/marketFrames.ts.
insert into public.dock_items (id, kind, name, price) values
  ('frame-rainbow', 'frame', 'Rainbow', 260),
  ('frame-hearts', 'frame', 'Hearts', 300),
  ('frame-blossom', 'frame', 'Cherry blossom', 340),
  ('frame-koi', 'frame', 'Koi pond', 420),
  ('frame-thunder', 'frame', 'Thunder', 450),
  ('frame-friends', 'frame', 'MIMO and friends', 480),
  ('frame-space', 'frame', 'Space trip', 560),
  ('frame-dragon', 'frame', 'Dragon', 800)
on conflict (id) do nothing;
