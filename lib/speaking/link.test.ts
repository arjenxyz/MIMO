import { beforeEach, describe, expect, it, vi } from "vitest";

// An in-memory stand-in for Supabase realtime broadcast: every member of a channel
// gets what the others send (not their own), like `broadcast: { self: false }`.
type Member = { name: string; handlers: { ev: string; fn: (m: { payload: unknown }) => void }[]; ch: FakeChannel };
const hub = new Map<string, Set<Member>>();
const sentLog: { name: string; event: string; payload: unknown }[] = [];
class FakeChannel {
  member: Member;
  constructor(public name: string) {
    this.member = { name, handlers: [], ch: this };
  }
  on(_type: string, filter: { event: string }, fn: (m: { payload: unknown }) => void) {
    this.member.handlers.push({ ev: filter.event, fn });
    return this;
  }
  subscribe(cb: (s: string) => void) {
    if (!hub.has(this.name)) hub.set(this.name, new Set());
    hub.get(this.name)!.add(this.member);
    setTimeout(() => cb("SUBSCRIBED"), 0);
    return this;
  }
  async send(m: { event: string; payload: unknown }) {
    sentLog.push({ name: this.name, event: m.event, payload: m.payload });
    for (const other of hub.get(this.name) ?? [])
      if (other !== this.member) for (const h of other.handlers) if (h.ev === m.event) setTimeout(() => h.fn({ payload: m.payload }), 0);
    return "ok";
  }
}
const fakeClient = {
  channel: (name: string) => new FakeChannel(name),
  removeChannel: async (ch: FakeChannel) => void hub.get(ch.name)?.delete(ch.member),
};
vi.mock("@/lib/store/remote", () => ({ supabase: () => fakeClient }));

const { BoardLink, PhoneLink } = await import("./link");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

describe("phone remote link", () => {
  beforeEach(() => {
    hub.clear();
    sentLog.length = 0;
  });

  it("pairs once, then only the paired phone can control the board", async () => {
    const cmds: unknown[] = [];
    let boardStatus = "";
    const board = new BoardLink((c) => cmds.push(c), (s) => (boardStatus = s));
    expect(await board.startPairing("123456")).toBe(true);

    const states: unknown[] = [];
    const phone = new PhoneLink((s) => states.push(s), () => {});
    expect(await phone.pair("123456")).toBe(true);
    await tick();
    expect(boardStatus).toBe("paired");
    expect(cmds).toContainEqual({ k: "sync" });

    // The code is used up: a second phone with the same code gets nothing.
    const intruder = new PhoneLink(() => {}, () => {});
    expect(await Promise.race([intruder.pair("123456"), tick(200).then(() => "timeout")])).not.toBe(true);

    await phone.send({ k: "draw" });
    await tick();
    expect(cmds).toContainEqual({ k: "draw" });

    // Messages on the wire are sealed: no command or state in plain text.
    const plain = JSON.stringify(sentLog.filter((m) => m.name.startsWith("sp-") && !m.name.startsWith("sp-pair")));
    expect(plain).not.toContain("draw");

    // Someone listening on the private channel can't replay or forge a command.
    const room = sentLog.find((m) => !m.name.startsWith("sp-pair"))!.name;
    const spy = new FakeChannel(room).subscribe(() => {}) as FakeChannel;
    await tick();
    const old = sentLog.filter((m) => m.name === room).at(-1)!;
    const before = cmds.length;
    await spy.send({ event: "link", payload: old.payload });
    await spy.send({ event: "link", payload: { box: { iv: "AAAAAAAAAAAAAAAA", ct: "AAAA" } } });
    await tick();
    expect(cmds.length).toBe(before);

    await board.sendState({ step: "idle" } as never);
    await tick();
    expect(states).toContainEqual({ step: "idle" });
  });

  it("disconnect from the board ends the phone's link", async () => {
    const board = new BoardLink(() => {}, () => {});
    await board.startPairing("654321");
    let phoneStatus = "";
    const phone = new PhoneLink(() => {}, (s) => (phoneStatus = s));
    await phone.pair("654321");
    await tick();
    await board.disconnect();
    await tick();
    expect(phoneStatus).toBe("ended");
  });
});
