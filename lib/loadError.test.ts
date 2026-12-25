import { describe, expect, it } from "vitest";
import { isLoadError } from "./loadError";

const at = "https://mimo.arjenofficial.com/_next/static/chunks";

describe("isLoadError", () => {
  it("knows a part that did not arrive", () => {
    expect(isLoadError("Loading chunk 3521 failed.")).toBe(true);
    expect(isLoadError("Loading CSS chunk 12 failed.")).toBe(true);
    expect(isLoadError("error loading dynamically imported module: x")).toBe(true);
  });
  it("knows a part from another version", () => {
    expect(isLoadError("d[e] is not a function", `TypeError: d[e] is not a function\n    at h (${at}/webpack-b852.js:1:157)\n    at 96034 (${at}/app/search/page-281b.js:1:214)`)).toBe(true);
    expect(isLoadError("Cannot read properties of undefined (reading 'call')", `TypeError: Cannot read properties of undefined (reading 'call')\n    at o (${at}/webpack-1.js:1:1)`)).toBe(true);
  });
  it("leaves the app's own mistakes alone", () => {
    expect(isLoadError("a.map is not a function", `TypeError: a.map is not a function\n    at t (${at}/app/page-1.js:1:1)\n    at h (${at}/webpack-b852.js:1:157)`)).toBe(false);
    expect(isLoadError("a.map is not a function")).toBe(false);
  });
});
