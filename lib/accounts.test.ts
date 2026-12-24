import { expect, it } from "vitest";
import { dockId, isFound } from "./accounts";

it("knows an account by its name or its ID", () => {
  const a = { name: "Bünyamin", number: 12 };
  expect(dockId(a)).toBe("#0012");
  expect(dockId({ number: null })).toBeNull();
  expect([isFound(a, "bün"), isFound(a, " #0012 "), isFound(a, "#12"), isFound(a, "dock-12"), isFound(a, "#1"), isFound({ name: "Ada" }, "#1")]).toEqual([true, true, true, true, false, false]);
  expect(dockId({ number: 12345 })).toBe("#12345");
});
