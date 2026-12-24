-- Twenty cards with characters that move; the drawings are in lib/marketCards.ts. The still cards stay as they are.
insert into public.dock_items (id, kind, name, price) values
  ('card-pond', 'card', 'Frog pond', 500),
  ('card-garden', 'card', 'Flower garden', 500),
  ('card-snow', 'card', 'Snow day', 550),
  ('card-rain', 'card', 'Rainy street', 550),
  ('card-beach', 'card', 'Beach day', 600),
  ('card-race', 'card', 'Big race', 600),
  ('card-cats', 'card', 'Cat house', 650),
  ('card-bakery', 'card', 'Cake machine', 650),
  ('card-camp', 'card', 'Night camp', 700),
  ('card-balloons', 'card', 'Up in the air', 700),
  ('card-dino', 'card', 'Dino land', 750),
  ('card-reef', 'card', 'Coral reef', 750),
  ('card-party', 'card', 'Dance party', 800),
  ('card-robots', 'card', 'Robot lab', 800),
  ('card-ghosts', 'card', 'Ghost house', 850),
  ('card-train', 'card', 'Night train', 900),
  ('card-coins', 'card', 'Coin run', 950),
  ('card-roofs', 'card', 'Moon ninjas', 1000),
  ('card-space', 'card', 'Moon walk', 1100),
  ('card-dragon', 'card', 'Dragon cave', 1200)
on conflict (id) do nothing;
