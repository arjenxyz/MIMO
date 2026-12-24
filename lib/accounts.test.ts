import { expect, it } from "vitest";
import { dockId, isFound } from "./accounts";

it("knows an account by its name or its ID", () => {
  const a = { name: "Bünyamin", number: 12 };
  expect(dockId(a)).toBe("dock-12");
  expect(dockId({ number: null })).toBeNull();
  expect([isFound(a, "bün"), isFound(a, " Dock-12 "), isFound(a, "dock-1"), isFound({ name: "Ada" }, "dock-1")]).toEqual([true, true, false, false]);
});
