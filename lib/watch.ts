/**
 * Watch together: what the room holds and the sums behind it. YouTube's own player shows the
 * video on each device; MIMO only shares which video it is and where it should be.
 */
/** #make-a-room. The channel was the one big watch room before, so its id stays. */
export const WATCH_CHANNEL = "watch-together";
export const RATES = [0.5, 0.75, 1, 1.25] as const;

export type WatchItem = {
  id: number;
  yt_id: string;
  title: string;
  author: string;
  suggested_by: string | null;
  suggested_name: string;
  status: "suggested" | "queued" | "playing" | "played";
  words: string[];
  duration: number | null;
  created_at: string;
  played_at: string | null;
};
export type WatchRoom = { item_id: number | null; playing: boolean; position: number; rate: number; at: string; next_at: string | null; next_note: string; shared: boolean; name: string; open: boolean };
export type WatchVote = { item_id: number; user_id: string };

const ID = /^[A-Za-z0-9_-]{11}$/;

/** The video id in a YouTube link (or a bare id), or null. */
export function youTubeId(input: string): string | null {
  const s = input.trim();
  if (ID.test(s)) return s;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const path = u.pathname.split("/").filter(Boolean);
  let id: string | null | undefined;
  if (host === "youtu.be") id = path[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") id = path[0] === "watch" ? u.searchParams.get("v") : ["shorts", "embed", "live", "v"].includes(path[0]) ? path[1] : null;
  return id && ID.test(id) ? id : null;
}

/** Where the video should be, in seconds. `now` is the server's time. */
export function placeNow(r: Pick<WatchRoom, "playing" | "position" | "rate" | "at">, now: number): number {
  return Math.max(0, r.playing ? r.position + ((now - Date.parse(r.at)) / 1000) * r.rate : r.position);
}

/** 65 → "1:05", 3700 → "1:01:40". */
export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** Most votes first, then the one that waits longest: the same order the server plays them in. */
export function byVotes(items: WatchItem[], votes: Map<number, string[]>): WatchItem[] {
  const n = (i: WatchItem) => votes.get(i.id)?.length ?? 0;
  return [...items].sort((a, b) => n(b) - n(a) || a.created_at.localeCompare(b.created_at) || a.id - b.id);
}

/** A gap in seconds that nobody notices. */
export const NEAR = 1.8;
/** Up to here a page plays a little faster or slower until it is in time again, so nobody misses a word. */
export const FAR = 10;

/**
 * What a page should do about its place in the video. Small gaps are left alone, middle ones are
 * closed by speed (a jump loses words), and nothing moves while the picture stands still: that is an ad or loading.
 * When a jump didn't help, the next one waits twice as long: on a slow line jumping again and again is worse.
 */
export function correction(o: { target: number; current: number; moving: boolean; sinceSeek: number; tries?: number; /** Already closing a gap by speed: go on until it is really gone. */ easing?: boolean }): "ok" | "wait" | "ease" | "seek" {
  const gap = Math.abs(o.target - o.current);
  if (gap <= (o.easing ? 0.4 : NEAR)) return "ok";
  if (gap <= FAR) return o.moving ? "ease" : "wait";
  if (!o.moving || o.sinceSeek < Math.min(4000 * 2 ** (o.tries ?? 0), 60_000)) return "wait";
  return "seek";
}

/** "in 3 hours", for the next watch time. */
export function untilText(at: string, now = Date.now()): string {
  const min = Math.round((Date.parse(at) - now) / 60_000);
  if (min <= 0) return "now";
  const [n, unit] = min < 60 ? [min, "minute"] : min < 48 * 60 ? [Math.round(min / 60), "hour"] : [Math.round(min / 1440), "day"];
  return `in ${n} ${unit}${n === 1 ? "" : "s"}`;
}

/** "ABCDEFGH" → "ABCD-EFGH", easier to read out loud. */
export const showCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** A room code from what someone typed or pasted (also a whole invite link), or null. */
export function readCode(input: string): string | null {
  const inLink = /[?&]room=([^&#\s]+)/.exec(input)?.[1];
  const code = (inLink ?? input).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length === 8 ? code : null;
}

/** The bot's "now playing" note in the room's chat. */
export function readWatch(v: unknown): { title: string; words: string[] } | null {
  const o = v as { kind?: unknown; title?: unknown; words?: unknown } | null;
  if (!o || typeof o !== "object" || o.kind !== "watch" || typeof o.title !== "string") return null;
  return { title: o.title.slice(0, 200), words: Array.isArray(o.words) ? o.words.filter((w): w is string => typeof w === "string").slice(0, 8) : [] };
}

export function watchError(message: string | undefined): string {
  const m = message ?? "";
  if (m.includes("bad link")) return "That isn’t a YouTube video link. Copy the link from YouTube and try again.";
  if (m.includes("not embeddable")) return "The owner of this video doesn’t let other sites play it. Pick another one.";
  if (m.includes("no youtube")) return "YouTube can’t be reached right now. Try again in a moment.";
  if (m.includes("in the list")) return "This video is already in the list.";
  if (m.includes("three videos")) return "You have 3 videos waiting. Remove one first.";
  if (m.includes("list full")) return "The list is full. Watch some videos first!";
  if (m.includes("not suitable")) return "This video doesn’t fit here. Pick another one.";
  if (m.includes("one room")) return "You already have an open room. Close it first.";
  if (m.includes("room name")) return "Give the room a name with 2 to 40 letters.";
  if (m.includes("bad code")) return "No room has this code. Check it, or ask for a new one.";
  if (m.includes("room full")) return "The room is full.";
  if (m.includes("no room")) return "This room is closed, or you aren’t in it any more.";
  if (m.includes("not available")) return "This isn’t possible right now.";
  if (m.includes("slow down")) return "That’s a lot at once. Wait a few seconds.";
  if (m.includes("length")) return "A message can have up to 2000 letters.";
  if (m.includes("too many emoji")) return "This message has enough different reactions.";
  if (m.includes("no message")) return "That message isn’t there any more.";
  if (m.includes("no video")) return "That video isn’t there any more, or it is private.";
  if (m.includes("bad words")) return "Those words can’t be used. Each one can be up to 40 letters.";
  if (m.includes("bad time")) return "Pick a time in the next 60 days.";
  if (m.includes("kind words")) return "Please use kind words.";
  if (m.includes("spam")) return "JUSTO stopped this: it looks like spam.";
  if (m.includes("muted")) return "You can’t do this for a while. You can still watch.";
  if (m.includes("bad channel")) return "The room is closed for you right now.";
  if (m.includes("not allowed") || m.includes("not yours")) return "You can’t do that here.";
  if (m.includes("sign in")) return "Sign in first.";
  return "That didn’t work. Try again.";
}
