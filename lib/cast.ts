import type { PixelName } from "./pixelFriends";

/**
 * Mimo and its friends, who run The Dock together. Each one has one job.
 * Names: JUSTO from "just" (fair), LENTO is Italian for "slow", HOPO hops, DUKO is the duck.
 */
export type CastName = "MIMO" | "JUSTO" | "LENTO" | "HOPO" | "DUKO";
export type Friend = {
  name: CastName;
  who: PixelName;
  /** The circle behind the face. */
  back: string;
  /** One short line for the member list. */
  job: string;
  /** Who this is, for the profile card. */
  about: string;
  since: string;
};

export const CAST: readonly Friend[] = [
  { name: "MIMO", who: "mimo", back: "#2b43d8", job: "Started it all", about: "Mimo started this place. It tells you what is new, and its friends help with the rest.", since: "20 December 2026" },
  { name: "JUSTO", who: "badger", back: "#bcd0ff", job: "Keeps the rules", about: "Justo loves rules, and they are the same for everyone. It always warns you first.", since: "24 December 2026" },
  { name: "LENTO", who: "snail", back: "#cdebd8", job: "Brings the daily word", about: "Lento is slow, and that is good: one new word a day, and you don’t forget it.", since: "24 December 2026" },
  { name: "HOPO", who: "frog", back: "#ffe08a", job: "Asks daily questions", about: "Hopo wants to know everything. Every day it asks you to write one sentence.", since: "24 December 2026" },
  { name: "DUKO", who: "duck", back: "#ffc9bd", job: "Opens the watch rooms", about: "Duko loves films. It opens the watch rooms and says which video is on.", since: "24 December 2026" },
];

/** The friend with this name. Mimo speaks when the name is not known. */
export const friendOf = (name: string): Friend => CAST.find((f) => f.name === name) ?? CAST[0];
