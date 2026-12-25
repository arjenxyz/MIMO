import type { MarketItem, MarketSet, Thing } from "./market";

/** How the Market is ordered: themes to look for, what stands in front today, and the order in a department. */
export type Theme = "animals" | "nature" | "sea" | "space" | "food" | "magic" | "fun" | "simple";
export const THEMES: { id: Theme; name: string }[] = [
  { id: "animals", name: "Animals" },
  { id: "nature", name: "Nature" },
  { id: "sea", name: "Sea" },
  { id: "space", name: "Space" },
  { id: "food", name: "Food" },
  { id: "magic", name: "Magic" },
  { id: "fun", name: "Fun" },
  { id: "simple", name: "Simple" },
];
const IN: Record<Theme, string> = {
  animals: "frame-cat frame-frog frame-bunny frame-panda frame-dinos frame-snake card-pond card-cats card-dino set-art-koi set-art-savanna",
  nature:
    "frame-flowers frame-snow frame-rainbow frame-autumn frame-blossom frame-thunder card-garden card-snow card-rain card-camp banner-farm banner-bamboo banner-rain banner-desert banner-garden banner-blossom banner-autumn banner-waterfall banner-camp banner-snow banner-volcano set-sakura set-forest set-ice set-art-aurora set-art-forest set-art-lavender set-art-autumn set-art-cranes set-art-desert set-art-sunflower set-art-raingarden set-art-volcano set-art-jungle set-art-village set-art-tulips set-art-camp",
  sea: "frame-koi frame-shark card-sea card-reef card-beach banner-dock banner-beach banner-sea banner-lighthouse banner-ship set-ocean set-art-deep set-art-lagoon set-art-lighthouse",
  space: "frame-space frame-aurora frame-planets card-night card-space banner-space banner-lights set-galaxy set-art-planet set-art-crystal",
  food: "frame-donut frame-pizza frame-honey card-bakery banner-candy set-candy",
  magic: "frame-gems frame-flame frame-wings frame-devil frame-ghosts frame-crown frame-dragon card-ghosts card-dragon banner-castle set-castle set-art-skywhale set-art-lantern set-art-dragon set-art-phoenix set-art-cave set-art-moongarden set-art-pumpkin",
  fun: "frame-hearts frame-music frame-robot frame-neon frame-friends frame-cars frame-train card-race card-balloons card-party card-robots card-train card-coins card-roofs banner-balloons banner-train banner-library banner-city banner-market set-city set-art-sky set-art-rooftop set-art-bosphorus set-art-balloons set-art-train set-art-codenight set-art-runway",
  simple: "card-grape card-mint card-peach",
};
const OF = new Map(Object.entries(IN).flatMap(([theme, ids]) => ids.split(" ").map((id) => [id, theme as Theme])));
/** The theme of one of our drawings. A picture the developer added has none: it stands under "All". */
export const themeOf = (id: string): Theme | undefined => OF.get(id);

export type Sort = "low" | "high" | "name";
export const SORTS: { id: Sort; name: string }[] = [
  { id: "low", name: "Lowest price" },
  { id: "high", name: "Highest price" },
  { id: "name", name: "A to Z" },
];
const BY: Record<Sort, (a: Thing, b: Thing) => number> = {
  low: (a, b) => a.price - b.price || a.name.localeCompare(b.name, "en"),
  high: (a, b) => b.price - a.price || a.name.localeCompare(b.name, "en"),
  name: (a, b) => a.name.localeCompare(b.name, "en"),
};
/** A department in order. What a member has already stands at the end, so the shelf begins with what is new for them. */
export function arrange<T extends Thing>(things: T[], sort: Sort, owned: string[], theme: Theme | null = null): T[] {
  const mine = (t: T) => Number(owned.includes(t.id));
  return things.filter((t) => !theme || themeOf(t.id) === theme).sort((a, b) => mine(a) - mine(b) || BY[sort](a, b));
}

/** A few things for the front of the shop: from cheap to dear, others every day, and first what the member doesn't have. */
export function shelf<T extends Thing>(things: T[], owned: string[], day: number, n = 4): T[] {
  const free = things.filter((t) => !owned.includes(t.id)).sort(BY.low);
  if (free.length < n) return [...free, ...things.filter((t) => owned.includes(t.id)).sort(BY.low)].slice(0, n);
  return Array.from({ length: n }, (_, i) => {
    const [from, to] = [Math.floor((i * free.length) / n), Math.floor(((i + 1) * free.length) / n)];
    return free[from + (day % (to - from))];
  });
}

/** The set in the window. It changes every day; one the member has comes only when they have them all. */
export function inWindow(sets: MarketSet[], owned: string[], day: number): MarketSet | null {
  const free = sets.filter((s) => !owned.includes(s.id));
  const from = [...(free.length ? free : sets)].sort((a, b) => a.id.localeCompare(b.id));
  return from.length ? from[day % from.length] : null;
}
export const forSale = <T extends MarketItem | MarketSet>(things: T[]) => things.filter((t) => t.on_sale);
