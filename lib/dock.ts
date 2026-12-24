/** Channels under their headings (categories), like the channel list of a chat app. */
import type { ChatChannelRow } from "./chat";

export type Category = { id: number; name: string; position: number };
/** `cat` is null for channels without a heading; they stand at the top. */
export type Group<T> = { cat: Category | null; channels: T[] };
type Row = Pick<ChatChannelRow, "id" | "position" | "category_id">;

/** One group for the loose channels, then one for each category, in their order. */
export function groupChannels<T extends Row>(channels: T[], categories: Category[]): Group<T>[] {
  const cats = [...categories].sort((a, b) => a.position - b.position || a.id - b.id);
  const rows = [...channels].sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1));
  const known = new Set(cats.map((c) => c.id));
  return [
    { cat: null, channels: rows.filter((c) => c.category_id == null || !known.has(c.category_id)) },
    ...cats.map((cat) => ({ cat, channels: rows.filter((c) => c.category_id === cat.id) })),
  ];
}

/** One place up or down. At the end of a category, the channel goes into the next one. */
export function stepChannel<T extends Row>(groups: Group<T>[], id: string, by: 1 | -1): Group<T>[] {
  const g = groups.findIndex((x) => x.channels.some((c) => c.id === id));
  if (g < 0) return groups;
  const i = groups[g].channels.findIndex((c) => c.id === id);
  if (i + by >= 0 && i + by < groups[g].channels.length) return placeChannel(groups, id, g, by > 0 ? i + 2 : i - 1);
  const to = g + by;
  return to < 0 || to >= groups.length ? groups : placeChannel(groups, id, to, by > 0 ? 0 : groups[to].channels.length);
}

/** Puts a channel into group `to`, before the row that is at `index` now. */
export function placeChannel<T extends Row>(groups: Group<T>[], id: string, to: number, index: number): Group<T>[] {
  const from = groups.findIndex((x) => x.channels.some((c) => c.id === id));
  if (from < 0 || !groups[to]) return groups;
  const old = groups[from].channels.findIndex((c) => c.id === id);
  const row = groups[from].channels[old];
  const at = from === to && old < index ? index - 1 : index;
  return groups.map((g, n) => {
    let list = g.channels;
    if (n === from) list = list.filter((c) => c.id !== id);
    if (n === to) list = [...list.slice(0, at), row, ...list.slice(at)];
    return list === g.channels ? g : { ...g, channels: list };
  });
}

/** A category one place up or down. The loose channels stay at the top. */
export function stepCategory<T>(groups: Group<T>[], id: number, by: 1 | -1): Group<T>[] {
  const i = groups.findIndex((g) => g.cat?.id === id);
  const j = i + by;
  if (i < 1 || j < 1 || j >= groups.length) return groups;
  const next = [...groups];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** What the database needs to keep this order. */
export const layoutOf = <T extends Row>(groups: Group<T>[]) => ({
  categories: groups.flatMap((g) => (g.cat ? [g.cat.id] : [])),
  channels: groups.flatMap((g) => g.channels.map((c) => ({ id: c.id, category: g.cat?.id ?? null }))),
});

export const SLOW: readonly (readonly [number, string])[] = [
  [0, "Off"],
  [5, "5 seconds"],
  [15, "15 seconds"],
  [30, "30 seconds"],
  [60, "1 minute"],
  [300, "5 minutes"],
  [900, "15 minutes"],
  [3600, "1 hour"],
  [21600, "6 hours"],
];
export function waitText(sec: number): string {
  if (sec < 60) return sec === 1 ? "1 second" : `${sec} seconds`;
  const min = Math.ceil(sec / 60);
  if (min < 60) return min === 1 ? "1 minute" : `${min} minutes`;
  const h = Math.ceil(min / 60);
  return h === 1 ? "1 hour" : `${h} hours`;
}

export const channelSlug = (v: string) =>
  v.toLowerCase().replace(/[ıİ]/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-+/, "").slice(0, 30);

/** The first free name for a copy: book-club-2, book-club-3… */
export function copyName(id: string, taken: string[]): string {
  const stem = id.replace(/-\d{1,2}$/, "").slice(0, 27);
  for (let n = 2; ; n++) if (!taken.includes(`${stem}-${n}`)) return `${stem}-${n}`;
}
