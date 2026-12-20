"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { chatError } from "@/lib/chat";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";
import type { Account } from "./Members";

type Sb = ReturnType<typeof createClient>;
const client = (): Sb | null => {
  try {
    return createClient();
  } catch {
    return null;
  }
};

type Conversation = {
  id: number;
  user_a: string;
  user_b: string;
  name_a: string;
  name_b: string;
  requested_by: string;
  status: "pending" | "accepted" | "declined";
  updated_at: string;
  last_message_at: string | null;
};
type DmMessage = { id: number; conversation_id: number; author_id: string | null; body: string; created_at: string };

const when = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

const REASONS = ["Rude or hurtful", "Bullying", "Not safe for kids", "Asked for private things", "Spam", "Something else"];

function Face({ name, pic, size = 36 }: { name: string; pic: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  return pic && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={pic} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-hl font-serif font-bold uppercase text-ink" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {Array.from(name)[0] ?? "?"}
    </span>
  );
}

/** Asks the server for a conversation with someone. Returns its id, or an error for the person. */
export async function requestDm(user: string): Promise<{ id: number } | { error: string }> {
  const { data, error } = (await client()?.rpc("dm_request", { p_user: user })) ?? { data: null, error: { message: "" } };
  if (error) return { error: chatError(error.message) };
  return { id: data as number };
}

/** Direct messages: requests first, then conversations. Nobody else, the developer included, can read them. */
export function DirectMessages({ me, accounts, open, onOpened, dmOn }: { me: string; accounts: Account[]; open: number | null; onOpened: () => void; dmOn: boolean }) {
  const [list, setList] = useState<Conversation[] | null>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [allow, setAllow] = useState(true);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState("");
  const [menuFor, setMenuFor] = useState<DmMessage | null>(null);
  const [reporting, setReporting] = useState<DmMessage | null>(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [toast, setToast] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const currentRef = useRef<number | null>(null);
  currentRef.current = current;

  const load = useCallback(async () => {
    const sb = client();
    if (!sb) return setList([]);
    const [c, b, s] = await Promise.all([
      sb.from("dm_conversations").select("id,user_a,user_b,name_a,name_b,requested_by,status,updated_at,last_message_at").order("updated_at", { ascending: false }).limit(100),
      sb.from("chat_blocks").select("blocked_id"),
      sb.from("dm_settings").select("allow").eq("user_id", me).maybeSingle(),
    ]);
    setList((c.data as Conversation[] | null) ?? []);
    setBlocked(new Set(((b.data as { blocked_id: string }[] | null) ?? []).map((x) => x.blocked_id)));
    setAllow((s.data as { allow: boolean } | null)?.allow ?? true);
  }, [me]);
  const loadMessages = useCallback(async (id: number) => {
    const { data } = (await client()?.from("dm_messages").select("id,conversation_id,author_id,body,created_at").eq("conversation_id", id).order("created_at", { ascending: true }).limit(500)) ?? {
      data: [],
    };
    setMessages((data as DmMessage[]) ?? []);
  }, []);

  useEffect(() => {
    void load();
    const sb = client();
    const live = sb
      ?.channel(`dm-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "dm_conversations" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "dm_messages" }, () => {
        if (currentRef.current) void loadMessages(currentRef.current);
      })
      .subscribe();
    const back = () => {
      if (document.visibilityState !== "visible") return;
      void load();
      if (currentRef.current) void loadMessages(currentRef.current);
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      if (live) void sb?.removeChannel(live);
    };
  }, [load, loadMessages]);

  useEffect(() => {
    if (open) {
      setCurrent(open);
      onOpened();
    }
  }, [open, onOpened]);
  useEffect(() => {
    setMessages([]);
    setProblem(null);
    if (current) void loadMessages(current);
  }, [current, loadMessages]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const other = (c: Conversation) => (c.user_a === me ? { id: c.user_b, name: c.name_b } : { id: c.user_a, name: c.name_a });
  const picOf = (id: string) => accounts.find((a) => a.id === id)?.avatar ?? null;
  const conv = list?.find((c) => c.id === current) ?? null;

  async function rpc(fn: string, args: Record<string, unknown>, done?: string) {
    const { error } = (await client()?.rpc(fn, args)) ?? { error: null };
    if (error) {
      setProblem(chatError(error.message));
      return false;
    }
    setProblem(null);
    if (done) setToast(done);
    void load();
    if (currentRef.current) void loadMessages(currentRef.current);
    return true;
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!conv || !text.trim() || busy) return;
    setBusy(true);
    const ok = await rpc("dm_send", { p_id: conv.id, p_body: text });
    setBusy(false);
    if (ok) setText("");
  }

  async function start(id: string) {
    setPicking(false);
    setQ("");
    const r = await requestDm(id);
    if ("error" in r) return setProblem(r.error);
    setProblem(null);
    await load();
    setCurrent(r.id);
  }

  if (!dmOn)
    return (
      <div className="grid flex-1 place-items-center px-6 py-10 text-center">
        <div className="flex max-w-[360px] flex-col items-center gap-3">
          <span className="grid h-16 w-16 -rotate-3 place-items-center rounded-2xl bg-soft text-mute">
            <Icon name="lock" size={28} />
          </span>
          <h2 className="headword text-[24px] leading-tight">Direct messages are off</h2>
          <p className="text-[15px] text-mute">The developer has turned off direct messages for now. You can still talk in the channels.</p>
        </div>
      </div>
    );

  // One conversation.
  if (conv) {
    const o = other(conv);
    const mineRequest = conv.requested_by === me;
    const isBlocked = blocked.has(o.id);
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-2 px-3 pt-3 md:px-6">
          <button type="button" onClick={() => setCurrent(null)} className="tap inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-mute hover:bg-soft hover:text-ink">
            <Icon name="back" size={16} /> All messages
          </button>
          <span className="ml-auto" />
          <button
            type="button"
            onClick={() => void rpc("chat_block", { p_user: o.id, p_on: !isBlocked }, isBlocked ? `${o.name} is unblocked.` : `${o.name} is blocked. They can’t write to you.`)}
            className="tap inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-soft px-3 text-[14px] font-semibold"
          >
            <Icon name="block" size={15} /> {isBlocked ? "Unblock" : "Block"}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 md:px-6">
          <div className="mt-4 flex items-center gap-3">
            <Face name={o.name} pic={picOf(o.id)} size={44} />
            <div className="min-w-0">
              <h2 className="headword text-[22px] leading-tight">{o.name}</h2>
              <p className="text-[13px] text-mute">Only you and {o.name} can see these messages.</p>
            </div>
          </div>
          {conv.status === "pending" && mineRequest && (
            <p className="mt-4 rounded-xl bg-soft px-3.5 py-3 text-[14.5px]">Your request is waiting. You can write once {o.name} accepts it.</p>
          )}
          {conv.status === "pending" && !mineRequest && (
            <div className="mt-4 rounded-xl bg-hl/40 px-3.5 py-3">
              <p className="text-[15px]">
                <span className="font-semibold">{o.name}</span> wants to send you messages. Accept only if you know them and want to talk.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button type="button" onClick={() => void rpc("dm_respond", { p_id: conv.id, p_accept: true })} className="press tap min-h-[40px] rounded-xl bg-co px-4 font-semibold text-white">
                  Accept
                </button>
                <button type="button" onClick={() => void rpc("dm_respond", { p_id: conv.id, p_accept: false }).then(() => setCurrent(null))} className="tap min-h-[40px] rounded-xl bg-paper px-4 font-semibold">
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => void rpc("chat_block", { p_user: o.id, p_on: true }, `${o.name} is blocked.`).then(() => rpc("dm_respond", { p_id: conv.id, p_accept: false })).then(() => setCurrent(null))}
                  className="tap min-h-[40px] rounded-xl px-3 font-semibold text-bad hover:bg-badbg"
                >
                  Decline and block
                </button>
              </div>
            </div>
          )}
          {conv.status === "declined" && <p className="mt-4 rounded-xl bg-soft px-3.5 py-3 text-[14.5px] text-mute">This request was declined.</p>}
          <ol className="mt-4 flex flex-col gap-2">
            {messages.map((m) => {
              const mine = m.author_id === me;
              return (
                <li key={m.id} className={`group flex items-end gap-1 ${mine ? "justify-end" : "justify-start"}`}>
                  {mine && (
                    <button type="button" onClick={() => setMenuFor(m)} aria-label="Message options" className="tap grid h-8 w-8 place-items-center rounded-full text-mute hover:bg-soft md:opacity-0 md:group-hover:opacity-100">
                      <Icon name="more" size={18} />
                    </button>
                  )}
                  <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${mine ? "rounded-br-md bg-co text-white" : "rounded-bl-md bg-soft"}`}>
                    <p className="whitespace-pre-wrap break-words text-[15.5px] leading-relaxed">{m.body}</p>
                    <p className={`mt-0.5 text-right text-[11px] ${mine ? "text-white/70" : "text-mute"}`}>{when(m.created_at)}</p>
                  </div>
                  {!mine && (
                    <button type="button" onClick={() => setMenuFor(m)} aria-label="Message options" className="tap grid h-8 w-8 place-items-center rounded-full text-mute hover:bg-soft md:opacity-0 md:group-hover:opacity-100">
                      <Icon name="more" size={18} />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
          <div ref={end} />
        </div>
        {problem && <p className="mx-3 mb-1 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad md:mx-6">{problem}</p>}
        {conv.status === "accepted" && !isBlocked ? (
          <form onSubmit={(e) => void send(e)} className="mx-3 mb-[calc(0.6rem+env(safe-area-inset-bottom))] mt-1 flex items-end gap-2 rounded-xl bg-soft py-1.5 pl-3 pr-1.5 ring-co/40 focus-within:ring-2 md:mx-6 md:mb-5">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder={`Message ${o.name}`}
              aria-label={`Message ${o.name}`}
              className="max-h-[200px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[16px] outline-none placeholder:text-mute"
            />
            <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="press tap grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-co text-white disabled:opacity-40">
              <Icon name="send" size={18} />
            </button>
          </form>
        ) : isBlocked ? (
          <p className="mx-3 mb-4 rounded-xl bg-soft px-3.5 py-2.5 text-[14px] text-mute md:mx-6">You blocked {o.name}. Unblock to write again.</p>
        ) : null}

        {menuFor && (
          <Modal onClose={() => setMenuFor(null)} label="Message options" width={340}>
            <ul className="flex flex-col gap-0.5 text-[15.5px]">
              {menuFor.author_id === me ? (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      const m = menuFor;
                      setMenuFor(null);
                      void rpc("dm_delete", { p_id: m.id }, "Message deleted.");
                    }}
                    className="tap flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left text-bad hover:bg-badbg"
                  >
                    <Icon name="trash" size={19} /> Delete for both of us
                  </button>
                </li>
              ) : (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setReason(REASONS[0]);
                      setReporting(menuFor);
                      setMenuFor(null);
                    }}
                    className="tap flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-soft"
                  >
                    <Icon name="flag" size={19} /> Report this message
                  </button>
                </li>
              )}
            </ul>
          </Modal>
        )}
        {reporting && (
          <Modal onClose={() => setReporting(null)} label="Report this message" width={420}>
            <ModalHead id="dm-report" title="Report this message" onClose={() => setReporting(null)} note="The developer sees only this message, not the rest of your conversation." />
            <p className="mb-3 line-clamp-3 rounded-xl bg-soft px-3 py-2 text-[14px]">{reporting.body}</p>
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-[14px] font-semibold">What’s wrong?</legend>
              {REASONS.map((r) => (
                <label key={r} className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[15px] hover:bg-soft">
                  <input type="radio" name="dm-reason" checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-[rgb(var(--co))]" />
                  {r}
                </label>
              ))}
            </fieldset>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setReporting(null)} className="tap min-h-[44px] rounded-xl px-4 font-semibold text-mute hover:bg-soft">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const m = reporting;
                  setReporting(null);
                  void rpc("dm_report", { p_id: m.id, p_reason: reason }, "Thanks. The developer will look at it. You can also block this person.");
                }}
                className="press tap min-h-[44px] rounded-xl bg-co px-4 font-semibold text-white"
              >
                Send report
              </button>
            </div>
          </Modal>
        )}
        {toast && <div role="status" className="pop fixed bottom-24 left-4 right-4 z-[70] mx-auto max-w-[420px] rounded-xl bg-ink px-4 py-3 text-[14.5px] text-paper shadow-lg">{toast}</div>}
      </div>
    );
  }

  const requests = (list ?? []).filter((c) => c.status === "pending" && c.requested_by !== me);
  const rest = (list ?? []).filter((c) => !(c.status === "pending" && c.requested_by !== me) && c.status !== "declined");
  const people = accounts.filter((a) => a.id !== me && (q.trim() === "" || a.name.toLowerCase().includes(q.trim().toLowerCase()))).slice(0, 20);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 md:px-6">
      <div className="flex flex-col items-start gap-1 pb-2 pt-5 md:pt-6">
        <span className="grid h-14 w-14 -rotate-3 place-items-center rounded-2xl bg-hl text-ink">
          <Icon name="send" size={26} />
        </span>
        <h2 className="headword mt-2 text-[23px] leading-tight md:text-[28px]">Direct messages</h2>
        <p className="max-w-[600px] text-[14px] text-mute md:text-[15px]">
          Talk with one member in private. A conversation opens only after they accept your request. Never share passwords or private things like your address.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setPicking(true)} disabled={!allow} className="press tap inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-co px-4 font-semibold text-white disabled:opacity-40">
            <Icon name="plus" size={18} /> New message
          </button>
          <label className="flex items-center gap-2 text-[14px]">
            <input
              type="checkbox"
              checked={allow}
              onChange={(e) => {
                setAllow(e.target.checked);
                void rpc("dm_settings_save", { p_allow: e.target.checked }, e.target.checked ? "Members can send you requests again." : "Nobody can send you new requests.");
              }}
              className="h-4 w-4 accent-[rgb(var(--co))]"
            />
            Let members send me requests
          </label>
        </div>
      </div>
      {problem && <p className="mb-3 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">{problem}</p>}

      {requests.length > 0 && (
        <section className="mb-4 max-w-[700px]">
          <h3 className="mb-2 text-[12px] font-bold uppercase tracking-wide text-mute">Requests — {requests.length}</h3>
          <ul className="flex flex-col gap-2">
            {requests.map((c) => {
              const o = other(c);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-hl/30 px-3.5 py-3">
                  <Face name={o.name} pic={picOf(o.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{o.name}</span>
                    <span className="block text-[13px] text-mute">wants to send you messages · {when(c.updated_at)}</span>
                  </span>
                  <button type="button" onClick={() => void rpc("dm_respond", { p_id: c.id, p_accept: true })} className="press tap min-h-[38px] rounded-lg bg-co px-3 text-[14px] font-semibold text-white">
                    Accept
                  </button>
                  <button type="button" onClick={() => void rpc("dm_respond", { p_id: c.id, p_accept: false })} className="tap min-h-[38px] rounded-lg bg-paper px-3 text-[14px] font-semibold">
                    Decline
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {list === null ? (
        <p className="py-6 text-[15px] text-mute">Loading…</p>
      ) : rest.length === 0 ? (
        <p className="py-6 font-hand text-[20px] text-mute">no messages yet.</p>
      ) : (
        <ul className="flex max-w-[700px] flex-col gap-2">
          {rest.map((c) => {
            const o = other(c);
            return (
              <li key={c.id}>
                <button type="button" onClick={() => setCurrent(c.id)} className="tap flex w-full items-center gap-3 rounded-xl bg-soft px-3.5 py-3 text-left hover:bg-line">
                  <Face name={o.name} pic={picOf(o.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{o.name}</span>
                    <span className="block text-[13px] text-mute">
                      {blocked.has(o.id) ? "blocked" : c.status === "pending" ? "waiting for them to accept" : c.last_message_at ? `last message ${when(c.last_message_at)}` : "say hello"}
                    </span>
                  </span>
                  <Icon name="chevron" size={18} className="text-mute" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {picking && (
        <Modal onClose={() => setPicking(false)} label="New message" width={420}>
          <ModalHead id="dm-new" title="Who do you want to write to?" onClose={() => setPicking(false)} note="They get a request. Nothing is sent until they accept." />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members" aria-label="Search members" className="mb-2 min-h-[44px] w-full rounded-xl bg-soft px-3 text-[16px] outline-none ring-co/40 focus:ring-2" />
          <ul className="flex max-h-[50vh] flex-col gap-0.5 overflow-y-auto">
            {people.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => void start(a.id)} className="tap flex min-h-[46px] w-full items-center gap-2.5 rounded-xl px-2 text-left hover:bg-soft">
                  <Face name={a.name} pic={a.avatar} size={32} />
                  <span className="font-medium">{a.developer ? "Arjen" : a.name}</span>
                  {a.developer && <span className="text-[12px] font-semibold text-co">developer</span>}
                </button>
              </li>
            ))}
            {people.length === 0 && <li className="px-2 py-2 text-[14px] text-mute">Nobody found.</li>}
          </ul>
        </Modal>
      )}
      {toast && <div role="status" className="pop fixed bottom-24 left-4 right-4 z-[70] mx-auto max-w-[420px] rounded-xl bg-ink px-4 py-3 text-[14.5px] text-paper shadow-lg">{toast}</div>}
    </div>
  );
}
