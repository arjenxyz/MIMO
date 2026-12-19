import { describe, expect, it } from "vitest";
import { afterAsk, ASK_GAP_MS, mayAsk, platformOf } from "./installAsk";

describe("install box limits", () => {
  const t0 = new Date(2026, 11, 19, 9, 0).getTime();
  it("shows at most twice a day, hours apart", () => {
    expect(mayAsk(null, t0)).toBe(true);
    const one = afterAsk(null, t0);
    expect(mayAsk(one, t0 + 60_000)).toBe(false);
    expect(mayAsk(one, t0 + ASK_GAP_MS)).toBe(true);
    const two = afterAsk(one, t0 + ASK_GAP_MS);
    expect(two.count).toBe(2);
    expect(mayAsk(two, t0 + 3 * ASK_GAP_MS)).toBe(false);
  });
  it("starts again the next day", () => {
    const two = afterAsk(afterAsk(null, t0), t0 + ASK_GAP_MS);
    expect(mayAsk(two, new Date(2026, 11, 20, 8, 0).getTime())).toBe(true);
  });
  it("knows the phone", () => {
    expect(platformOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBe("ios");
    expect(platformOf("Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/131 Mobile Safari/537.36")).toBe("android");
    expect(platformOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15")).toBe("mac-safari");
    expect(platformOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15", 5)).toBe("ios");
    expect(platformOf("Mozilla/5.0 (Windows NT 10.0) Chrome/131 Safari/537.36")).toBe("other");
  });
});
