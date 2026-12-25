/**
 * The short film about The Dock. It looks like a channel, over #rules, but it opens over the whole screen.
 * Someone who comes into The Dock for the first time sees it at once (Rules.tsx).
 */
export const FILM = { id: "our-story", name: "our-story", seconds: 102 } as const;

/** A new cut of the film gets a new number here and in public/film: browsers keep these files for a year. */
const CUT = 1;
export const filmFile = (small: boolean) => `/film/the-dock-${CUT}-${small ? 720 : 1080}.mp4`;
/** Seen while the browser waits for a press; the film itself begins in the dark. */
export const FILM_POSTER = `/film/the-dock-${CUT}.jpg`;

/** 75 → "1:15" */
export const filmTime = (s: number) => {
  const n = Number.isFinite(s) ? Math.max(0, Math.floor(s)) : 0;
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
};

/** The player that stands in The Dock's layout (Film.tsx). */
type Player = { open: () => void; ready: () => void };
let player: Player | null = null;
export const setFilmPlayer = (p: Player | null) => void (player = p);

/** Opens the film and starts it. Call it from a press, so browsers allow the sound and the whole screen. */
export const openFilm = () => player?.open();

const SEEN = "mimo.dockFilm";
export function markFilmSeen() {
  try {
    localStorage.setItem(SEEN, "1");
  } catch {}
}
function wantsFirstFilm() {
  try {
    return localStorage.getItem(SEEN) === null && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * For the press that lets someone into The Dock for the first time. The server answers a moment after the press, and by then
 * a phone doesn't allow sound any more, so the player is made ready in the press itself. Call what comes back when they are in.
 */
export function firstFilm(): () => void {
  if (!wantsFirstFilm()) return () => {};
  player?.ready();
  return openFilm;
}
