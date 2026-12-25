import { beforeEach, describe, expect, it, vi } from "vitest";
import { knowsMimo, markTourDone, resetTour, tourDone } from "./tours";

function fakeStorage() {
  const box: Record<string, string> = {};
  const store = {
    getItem: (k: string) => box[k] ?? null,
    setItem: (k: string, v: string) => void (box[k] = v),
    removeItem: (k: string) => void delete box[k],
  };
  // Object.keys(localStorage) lists the saved names, as in a browser.
  return new Proxy(box, { get: (_, k: string) => store[k as keyof typeof store] ?? box[k] });
}

describe("tours", () => {
  beforeEach(() => vi.stubGlobal("localStorage", fakeStorage()));

  it("shows each tour once on a new device", () => {
    expect(tourDone()).toBe(false);
    markTourDone("home");
    expect(tourDone()).toBe(true);
    expect(tourDone("page.packs")).toBe(false);
  });

  it("shows no tour to a learner who studied on another device", () => {
    knowsMimo();
    expect(tourDone()).toBe(true);
    expect(tourDone("page.packs")).toBe(true);
  });

  it("brings all of them back from Settings", () => {
    knowsMimo();
    markTourDone("menu");
    resetTour();
    expect(tourDone()).toBe(false);
    expect(tourDone("menu")).toBe(false);
  });
});
