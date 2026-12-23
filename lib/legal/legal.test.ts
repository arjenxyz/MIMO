import { existsSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { legalEmail, sendLegalNotices } from "@/lib/server/legalMail";
import { CHANGES, LEAD_DAYS, dayStart, textFor, type LegalChange } from "./changes";
import { PRIVACY } from "./privacy";
import { RULES } from "./rules";
import { TERMS } from "./terms";
import { pieces, type LegalText } from "./types";

const logs = vi.hoisted(() => [] as string[]);
vi.mock("@/lib/server/log", () => ({ logSystem: async (level: string, _s: string, m: string) => void logs.push(`${level}: ${m}`) }));

const docs: [string, LegalText][] = [
  ["PRIVACY", PRIVACY],
  ["TERMS", TERMS],
  ["RULES", RULES],
  ...CHANGES.flatMap((c) => Object.entries(c.texts).map(([p, t]) => [`${c.key} ${p}`, t] as [string, LegalText])),
];

describe("legal texts", () => {
  it("splits bold words and links, and leaves odd addresses as text", () => {
    expect(pieces("a **b** [c](/d) e")).toEqual([{ text: "a " }, { text: "b", bold: true }, { text: " " }, { text: "c", href: "/d" }, { text: " e" }]);
    expect(pieces("[x](javascript:1)")).toEqual([{ text: "[x](javascript:1)" }]);
  });
  for (const [name, doc] of docs) {
    it(`${name}: both languages say the same things`, () => {
      const shape = (l: "tr" | "en") => doc[l].sections.map((s) => [s.id, s.b.map((b) => (Array.isArray(b) ? b.length : 0))]);
      expect(shape("en")).toEqual(shape("tr"));
    });
    it(`${name}: every link inside MIMO has a page`, () => {
      for (const l of ["tr", "en"] as const)
        for (const line of doc[l].sections.flatMap((s) => s.b.flat()))
          for (const p of pieces(line)) {
            expect(p.text).not.toMatch(/\*\*|\]\(/);
            if (p.href?.startsWith("/")) expect(existsSync(`app${p.href.split("?")[0]}/page.tsx`), p.href).toBe(true);
          }
    });
  }
});

const next: LegalText = { tr: { ...TERMS.tr, title: "Yeni" }, en: { ...TERMS.en, title: "New" } };
const change: LegalChange = { key: "t1", announced: "2027-01-01", effective: "2027-02-10", points: { tr: ["Bir <şey>"], en: ["One <thing>"] }, texts: { "/terms": next } };
const at = (d: string) => dayStart(d) + 3_600_000;

describe("changes to the legal texts", () => {
  it("every planned change leaves enough days, and has its own key", () => {
    for (const c of CHANGES) expect((dayStart(c.effective) - dayStart(c.announced)) / 86_400_000, c.key).toBeGreaterThanOrEqual(LEAD_DAYS);
    expect(new Set(CHANGES.map((c) => c.key)).size).toBe(CHANGES.length);
  });
  it("the old text counts until the day, then the new one", () => {
    expect(textFor("/terms", TERMS, at("2026-12-31"), [change])).toEqual({ text: TERMS, since: null, next: null });
    expect(textFor("/terms", TERMS, at("2027-02-09"), [change]).text).toBe(TERMS);
    expect(textFor("/terms", TERMS, at("2027-02-09"), [change]).next?.text).toBe(next);
    expect(textFor("/terms", TERMS, at("2027-02-10"), [change])).toEqual({ text: next, since: "2027-02-10", next: null });
    expect(textFor("/privacy", PRIVACY, at("2027-01-05"), [change]).next).toBeNull();
  });
  it("the email has both languages, the day and no raw marks", () => {
    const m = legalEmail(change);
    expect(m.subject).toContain("10 Şubat 2027");
    expect(m.text).toContain("10 February 2027");
    expect(m.html).toContain("One &lt;thing&gt;");
    expect(m.html).toContain("/terms");
  });
});

describe("telling members", () => {
  let saved: string[];
  let sent: { to: string[] }[];
  let status = 200;
  const sb = (users: { id: string; email?: string; created_at: string }[]) =>
    ({
      auth: { admin: { listUsers: async () => ({ data: { users }, error: null }) } },
      from: () => ({
        select: () => ({ eq: () => ({ order: () => ({ range: async (a: number, b: number) => ({ data: saved.slice(a, b + 1).map((user_id) => ({ user_id })), error: null }) }) }) }),
        upsert: async (rows: { user_id: string }[]) => (saved.push(...rows.map((r) => r.user_id)), { error: null }),
      }),
    }) as unknown as SupabaseClient;
  const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `u${i}`, email: `u${i}@x.test`, created_at: "2026-10-01T00:00:00Z" }));
  beforeEach(() => {
    saved = [];
    sent = [];
    status = 200;
    logs.length = 0;
    vi.stubEnv("RESEND_API_KEY", "k");
    vi.stubEnv("LEGAL_MAIL_FROM", "MIMO <a@x.test>");
    vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => {
      if (status === 200) sent.push(...JSON.parse(o.body));
      return { ok: status === 200, status };
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("each member once, 100 a day, one address per email", async () => {
    const db = sb([...people(130), { id: "late", email: "late@x.test", created_at: "2027-01-03T00:00:00Z" }, { id: "none", created_at: "2026-10-01T00:00:00Z" }]);
    await sendLegalNotices(db, at("2027-01-01"), [change]);
    expect(sent.length).toBe(100);
    await sendLegalNotices(db, at("2027-01-02"), [change]);
    await sendLegalNotices(db, at("2027-01-04"), [change]);
    expect(sent.length).toBe(130);
    expect(new Set(sent.map((m) => m.to.join())).size).toBe(130);
    expect(sent.every((m) => m.to.length === 1)).toBe(true);
  });
  it("remembers more than 1000 people", async () => {
    saved = people(1500).map((p) => p.id);
    await sendLegalNotices(sb(people(900)), at("2027-01-05"), [change]);
    expect(sent).toEqual([]);
  });
  it("a failed send is tried again, and too late is an error, not an email", async () => {
    status = 500;
    await sendLegalNotices(sb(people(2)), at("2027-01-01"), [change]);
    expect(saved).toEqual([]);
    status = 200;
    await sendLegalNotices(sb(people(2)), at("2027-01-20"), [change]);
    expect(sent).toEqual([]);
    expect(logs.at(-1)).toMatch(/^error: 2 members were not told/);
  });
  it("says so when the key is missing", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    await sendLegalNotices(sb(people(1)), at("2027-01-01"), [change]);
    expect(sent).toEqual([]);
    expect(logs.at(-1)).toMatch(/not set/);
  });
});
