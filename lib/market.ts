import { DOCK_PICTURES } from "./dockPictures";
import { CARD_IDS } from "./marketArt";
import { FRAME_IDS } from "./marketFrames";
import { isPainted } from "./painted";

/** Things of the Market. Its money is called mimos: members earn it by writing in the chat. */
export type ItemKind = "frame" | "card" | "banner";
export type MarketItem = {
  id: string;
  kind: ItemKind;
  name: string;
  price: number;
  /** The file the developer added; null for our own drawings. */
  image: string | null;
  dark: boolean;
  on_sale: boolean;
  /** Only the developer sees how many members own it. */
  sold?: number;
};
/** Three things with one picture, for one price. */
export type MarketSet = Pick<MarketItem, "id" | "name" | "price" | "on_sale" | "sold"> & { kind: "set"; parts: MarketItem[] };
export type Thing = MarketItem | MarketSet;
export const partsOf = (t: Thing): MarketItem[] => (t.kind === "set" ? t.parts : [t]);
/** What a member wears. */
export type Look = Partial<Record<ItemKind, MarketItem>>;
export type Market = { mimos: number; today: number; per: number; cap: number; owned: string[]; items: MarketItem[]; sets: MarketSet[] };

/** The Market stands in the place of a channel, like a watch room. */
export const MARKET = "market";
export const KINDS: { id: ItemKind; one: string; many: string; note: string }[] = [
  { id: "frame", one: "Frame", many: "Frames", note: "It stands around your picture, in the chat too." },
  { id: "card", one: "Card", many: "Cards", note: "A new look for your profile card. In some of them the characters move." },
  { id: "banner", one: "Banner", many: "Banners", note: "A moving picture at the top of your card." },
];
export const SET = { id: "set", one: "Set", many: "Full sets", note: "A frame, a card and a banner that make one big picture together." } as const;
/** Our drawn banners and their first colour, seen until the drawing is there. */
export const BANNER_TOPS: Record<string, string> = { ...Object.fromEntries(DOCK_PICTURES.slice(1).map((p) => [`banner-${p.id}`, p.top])), "banner-candy": "#8a4fc7", "banner-bamboo": "#1f6a5a", "banner-ship": "#2b2f9e", "banner-volcano": "#2a1240",
  "banner-set-ocean": "#2b6fe0", "banner-set-sakura": "#ffc2d4", "banner-set-forest": "#0f2f4a", "banner-set-ice": "#101c56", "banner-set-city": "#180b38", "banner-set-castle": "#4a3aa8", "banner-set-galaxy": "#0b0a2c", "banner-set-candy": "#ffa9d0" };

/** The drawing of a banner: some are also pictures for the top of the channels (dockPictures.ts), under their own name. */
export const bannerArt = (id: string) => DOCK_PICTURES.find((p) => `banner-${p.id}` === id)?.id ?? id;

const FILE = /^[a-z0-9-]{3,60}\.(png|webp|gif|jpg)$/;
/** One item as the server sends it, or null when this version of the site cannot show it. */
export function readItem(v: unknown): MarketItem | null {
  const x = v as Partial<MarketItem> | null;
  if (!x || typeof x.id !== "string" || typeof x.name !== "string" || !KINDS.some((k) => k.id === x.kind)) return null;
  const image = typeof x.image === "string" && FILE.test(x.image) ? x.image : null;
  if (!image && !isPainted(x.id) && ![...FRAME_IDS, ...CARD_IDS, ...Object.keys(BANNER_TOPS)].includes(x.id)) return null;
  return { id: x.id, kind: x.kind!, name: x.name, price: Number(x.price) || 0, image, dark: x.dark === true, on_sale: x.on_sale !== false, sold: typeof x.sold === "number" ? x.sold : undefined };
}
export const readItems = (v: unknown): MarketItem[] => (Array.isArray(v) ? v.map(readItem).filter((x): x is MarketItem => x !== null) : []);
/** The sets, with their pieces. A set whose pieces this version cannot show is left out. */
const readSets = (v: unknown, items: MarketItem[]): MarketSet[] =>
  (Array.isArray(v) ? v : []).flatMap((x: (Partial<Omit<MarketSet, "parts">> & { parts?: unknown }) | null) => {
    if (x?.kind !== "set" || typeof x.id !== "string" || typeof x.name !== "string" || !Array.isArray(x.parts)) return [];
    const parts = x.parts.flatMap((id) => items.filter((i) => i.id === id));
    if (!parts.length || parts.length !== x.parts.length) return [];
    return [{ id: x.id, kind: "set" as const, name: x.name, price: Number(x.price) || 0, on_sale: x.on_sale !== false, sold: typeof x.sold === "number" ? x.sold : undefined, parts }];
  });
export function readMarket(v: unknown): Market | null {
  const x = v as Record<string, unknown> | null;
  if (!x || typeof x.mimos !== "number") return null;
  const n = (k: string) => Math.max(0, Number(x[k]) || 0);
  const items = readItems(x.items);
  return { mimos: n("mimos"), today: n("today"), per: n("per"), cap: n("cap"), owned: Array.isArray(x.owned) ? x.owned.filter((i): i is string => typeof i === "string") : [], items, sets: readSets(x.items, items) };
}
/** Where a file the developer added is served from. A design that is only looked at is on this device ("blob:"). */
export const itemUrl = (i: MarketItem): string | null => (i.image?.startsWith("blob:") ? i.image : i.image ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/market/${i.image}` : null);

export function marketError(message: string | undefined): string {
  const m = message ?? "";
  if (m.includes("not enough")) return "You don’t have enough mimos yet.";
  if (m.includes("new price")) return "The price changed a moment ago. Look at it again.";
  if (m.includes("not for sale")) return "This left the Market.";
  if (m.includes("not yours")) return "You don’t have this yet.";
  if (m.includes("somebody owns it")) return "Somebody owns it, so it stays. You can take it off sale.";
  if (m.includes("not allowed")) return "Only the developer can do this.";
  return "That didn’t work. Check your connection and try again.";
}
