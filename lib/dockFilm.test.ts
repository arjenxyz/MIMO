import { afterEach, describe, expect, it, vi } from "vitest";
import { filmFile, filmTime, firstFilm, markFilmSeen, openFilm, setFilmPlayer } from "./dockFilm";

function browser(calm = false) {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: calm }) });
  const player = { open: vi.fn(), ready: vi.fn() };
  setFilmPlayer(player);
  return player;
}
afterEach(() => {
  setFilmPlayer(null);
  vi.unstubAllGlobals();
});

describe("the film of The Dock", () => {
  it("tells the time like a player", () => {
    expect([0, 9.9, 75, 102, NaN, -3].map(filmTime)).toEqual(["0:00", "0:09", "1:15", "1:42", "0:00", "0:00"]);
  });
  it("has a smaller file for phones", () => {
    expect(filmFile(true)).not.toBe(filmFile(false));
  });
  it("opens for someone who comes in for the first time, only after they are in", () => {
    const p = browser();
    const film = firstFilm();
    expect(p.ready).toHaveBeenCalledOnce();
    expect(p.open).not.toHaveBeenCalled();
    film();
    expect(p.open).toHaveBeenCalledOnce();
  });
  it("does not open by itself again once it was seen on this device", () => {
    const p = browser();
    markFilmSeen();
    firstFilm()();
    expect(p.ready).not.toHaveBeenCalled();
    expect(p.open).not.toHaveBeenCalled();
    // From the list it always opens.
    openFilm();
    expect(p.open).toHaveBeenCalledOnce();
  });
  it("does not start by itself for people who asked their device for less motion", () => {
    const p = browser(true);
    firstFilm()();
    expect(p.open).not.toHaveBeenCalled();
  });
});
