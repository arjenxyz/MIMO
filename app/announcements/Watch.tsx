"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { canMini, openMini } from "@/lib/miniWindow";
import { createClient } from "@/lib/supabase/client";
import { leaveLofi } from "@/lib/voice/lofi";
import { RATES, byVotes, clock, placeNow, watchError, type WatchItem } from "@/lib/watch";
import type { Watch } from "@/lib/watchRoom";
import { ChatPal } from "./ChatPal";
import { Icon } from "../ui/Icon";
import { ConfirmModal } from "../ui/Modal";
import type { Account } from "./Members";
import { Friends } from "../ui/pond/PixelFriend";
import { WatchPlayer, type PlayerStatus } from "./WatchPlayer";

export function Face({ a, size = 28 }: { a: { name: string; avatar: string | null }; size?: number }) {
  const [broken, setBroken] = useState(false);
  return a.avatar && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={a.avatar} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-hl font-serif font-bold uppercase text-[#15171e]" style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {Array.from(a.name)[0] ?? "?"}
    </span>
  );
}

/** The people with the video open. */
function Watching({ list, me }: { list: Account[]; me: string }) {
  const names = list.map((a) => (a.id === me ? "You" : a.name)).join(", ");
  return (
    <p className="flex min-w-0 items-center gap-2 text-[13.5px] text-mute" title={names}>
      {list.length > 0 && (
        <span className="flex shrink-0 -space-x-2" aria-hidden="true">
          {list.slice(0, 3).map((a) => (
            <span key={a.id} className="rounded-full ring-2 ring-soft">
              <Face a={a} size={28} />
            </span>
          ))}
        </span>
      )}
      <span className="truncate font-semibold tabular-nums">
        {list.length ? list.length : "Nobody is watching yet"}
        {list.length > 0 && <span className="max-sm:sr-only"> watching</span>}
        {list.length > 0 && <span className="sr-only">: {names}</span>}
      </span>
    </p>
  );
}

type Part = { id: "screen" | "chat" | "list"; text: string; count?: number; /** Something new is in it. */ dot?: boolean };

function Tabs<T extends Part>({ label, parts, on, onPick, className = "" }: { label: string; parts: readonly T[]; on: Part["id"]; onPick: (id: T["id"]) => void; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={`flex shrink-0 bg-paper px-2 shadow-[0_1px_0_rgb(var(--ink)/0.08)] ${className}`}>
      {parts.map((p) => (
        <button key={p.id} type="button" role="tab" aria-selected={on === p.id} onClick={() => onPick(p.id)} className={`tap relative flex min-h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 text-[15px] font-semibold flat:min-h-[40px] ${on === p.id ? "text-co after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-co" : "text-mute hover:text-ink"}`}>
          {p.text}
          {p.count ? <span className="min-w-[20px] rounded-full bg-soft px-1.5 text-[12px] leading-[20px] tabular-nums text-ink">{p.count}</span> : null}
          {p.dot && (
            <span className="h-2 w-2 rounded-full bg-co">
              <span className="sr-only">New messages</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** A video of the list. */
function VideoRow({ src, title, note, length, now, old, onPlay, onRemove }: { src: string | null; title: string; note: string; length: string | null; /** It is on the screen. */ now: boolean; old: boolean; onPlay?: () => void; onRemove?: () => void }) {
  const [broken, setBroken] = useState(false);
  const picture = (
    <span className="relative grid h-[58px] w-[103px] place-items-center overflow-hidden rounded-lg bg-soft text-mute">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        !onPlay && <Icon name="play" size={20} />
      )}
      {onPlay && (
        <span className="relative grid h-8 w-8 place-items-center rounded-full bg-co text-white group-hover:bg-coink">
          <Icon name={old ? "refresh" : "play"} size={16} />
        </span>
      )}
      {length && <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 text-[11px] font-semibold leading-[16px] tabular-nums text-white">{length}</span>}
    </span>
  );
  const say = old ? "Play again" : "Play now";
  return (
    <li className={`flex items-center gap-3 rounded-xl p-2 ${now ? "bg-co/[0.07]" : "hover:bg-ink/[0.025]"}`}>
      {onPlay ? (
        <button type="button" onClick={onPlay} aria-label={`${say}: ${title}`} title={say} className="tap group shrink-0 rounded-lg">
          {picture}
        </button>
      ) : (
        <span className="shrink-0">{picture}</span>
      )}
      <div className="min-w-0 flex-1">
        {now && <p className="text-[12px] font-semibold text-co">On the screen now</p>}
        <p className="line-clamp-2 break-words text-[14.5px] font-semibold leading-snug" title={title}>
          {title}
        </p>
        <p className="mt-0.5 truncate text-[12.5px] text-mute">{note}</p>
      </div>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove: ${title}`} title="Remove" className="tap grid h-10 w-9 shrink-0 place-items-center rounded-full text-mute hover:bg-badbg hover:text-bad">
          <Icon name="trash" size={17} />
        </button>
      )}
    </li>
  );
}

const STATUS: Record<PlayerStatus, { text: string; look: string }> = {
  loading: { text: "Opening the video…", look: "text-mute" },
  together: { text: "In time with everyone", look: "text-ok" },
  catching: { text: "Catching up…", look: "text-mute" },
  "paused-here": { text: "You paused", look: "text-ink" },
  away: { text: "You moved", look: "text-ink" },
  paused: { text: "Paused for everyone", look: "text-mute" },
  tap: { text: "Press play in the video", look: "text-ink" },
  blocked: { text: "Can’t play here", look: "text-bad" },
  offline: { text: "No YouTube", look: "text-bad" },
};

/** The speed for everyone, with its own small list. */
function Speed({ value, rates, onPick }: { value: number; rates: readonly number[]; onPick: (rate: number) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const key = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus();
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    // A press on the video never reaches this page; it only takes the focus.
    const left = () => setOpen(false);
    document.addEventListener("pointerdown", away);
    window.addEventListener("blur", left);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("blur", left);
    };
  }, [open]);
  const close = () => {
    setOpen(false);
    key.current?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") setOpen(false);
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const all = [...box.current!.querySelectorAll<HTMLElement>("[role=menuitemradio]")];
      const n = all.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1);
      all[(n + all.length) % all.length].focus();
    }
  };
  return (
    <span ref={box} onKeyDown={onKey} className="relative block shrink-0">
      <button ref={key} type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Speed for everyone: ${value}×`} title="Speed for everyone" className={`press tap grid h-11 w-11 place-items-center rounded-full max-[359px]:w-10 text-[13.5px] font-semibold tabular-nums hover:bg-paper flat:h-10 flat:w-10 ${open ? "bg-paper" : ""}`}>
        {value}×
      </button>
      {open && (
        <span role="menu" aria-label="Speed for everyone" className="absolute bottom-full left-0 z-30 flat:left-auto flat:right-0 mb-1.5 block max-h-[calc(100dvh-110px)] w-[104px] overflow-y-auto rounded-xl bg-paper p-1 shadow-[0_4px_20px_rgb(var(--ink)/0.2)]">
          {[...rates].reverse().map((r) => (
            <button
              key={r}
              type="button"
              role="menuitemradio"
              aria-checked={r === value}
              tabIndex={-1}
              onClick={() => {
                close();
                if (r !== value) onPick(r);
              }}
              className={`flex h-10 w-full items-center justify-center rounded-lg text-[14.5px] font-semibold tabular-nums outline-none ${r === value ? "bg-co text-white" : "hover:bg-soft focus-visible:bg-soft"}`}
            >
              {r}×
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

const KEY = "press tap grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-paper max-[359px]:w-10 flat:h-10 flat:w-10";

/** Ten seconds back or on: a round arrow with the number in it. */
function Ten({ on = false }: { on?: boolean }) {
  return (
    <svg width={26} height={26} viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8.2 5.2A9.4 9.4 0 1 0 13 3.9H9.6M12.2 1.3 9.6 3.9l2.6 2.6" transform={on ? "matrix(-1 0 0 1 26 0)" : undefined} />
      <text x="13" y="16.4" textAnchor="middle" fill="currentColor" stroke="none" fontSize="8.6" fontWeight="700">
        10
      </text>
    </svg>
  );
}

/** Play, pause, jump and speed, for everyone in the room. */
function HostBar({ item, w, run, onStop, onMove }: { item: WatchItem; w: Watch; /** The one who presses comes along too. */ onMove: () => void; run: (fn: string, args: Record<string, unknown>) => Promise<boolean>; onStop: () => void }) {
  const [, tick] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const room = w.room!;
  useEffect(() => {
    if (!room.playing) return;
    const t = window.setInterval(() => tick((n) => n + 1), 500);
    return () => window.clearInterval(t);
  }, [room.playing]);
  const length = item.duration;
  const place = Math.min(placeNow(room, w.serverNow()), length ?? Infinity);
  const go = (action: string, value: number | null = null) => {
    // The button answers at once; the others follow when the server has it.
    const at = Math.max(0, action === "seek" ? value! : place);
    const change = {
      position: length ? Math.min(at, length) : at,
      at: new Date(w.serverNow()).toISOString(),
      ...(action === "play" || action === "pause" ? { playing: action === "play" } : action === "rate" ? { rate: value! } : {}),
    };
    w.act(change, () => run("watch_control", { p_item: item.id, p_action: action, p_value: value }));
    onMove();
  };
  const drop = () => {
    if (drag === null) return;
    go("seek", drag);
    setDrag(null);
  };
  const at = drag ?? place;
  return (
    <div className="flex flex-col flat:flex-row flat:items-center flat:gap-1.5" role="group" aria-label="Controls for everyone">
      <span className="flex items-center gap-2.5 px-2 text-[13px] font-semibold tabular-nums sm:px-0 flat:order-2 flat:px-0 flat:mx-1 flat:min-w-0 flat:flex-1">
        {length ? (
          <>
            <span className="min-w-[34px]">{clock(at)}</span>
            <input
              type="range"
              min={0}
              max={Math.floor(length)}
              step={1}
              value={Math.floor(at)}
              onChange={(e) => setDrag(Number(e.target.value))}
              onPointerUp={drop}
              onKeyUp={drop}
              // The finger only scrolled the page over the bar: nothing was chosen.
              onPointerCancel={() => setDrag(null)}
              onBlur={() => setDrag(null)}
              aria-label="Place in the video, for everyone"
              aria-valuetext={clock(at)}
              className="seek seek-soft h-8 min-w-0 flex-1"
              style={{ "--p": `${Math.min(100, (at / length) * 100)}%` } as React.CSSProperties}
            />
            <span className="min-w-[34px] text-right text-mute">{clock(length)}</span>
          </>
        ) : (
          <span className="py-2 font-normal text-mute">Watch too, to see the time</span>
        )}
      </span>
      {/* Play is in the middle; the end of the video stands apart. On its side a phone has them all in one line with the bar. */}
      <span className="grid grid-cols-[1fr_auto_1fr] items-center flat:contents">
        <span className="col-start-2 flex items-center gap-1 min-[360px]:gap-2 wide:gap-3 flat:contents">
          <span className="flat:order-3">
            <Speed value={room.rate} rates={RATES} onPick={(r) => go("rate", r)} />
          </span>
          <button type="button" onClick={() => go("seek", Math.max(0, place - 10))} aria-label="Back 10 seconds" title="Back 10 seconds" className={`${KEY} flat:max-[780px]:hidden`}>
            <Ten />
          </button>
          <button type="button" onClick={() => go(room.playing ? "pause" : "play")} aria-label={room.playing ? "Pause for everyone" : "Play for everyone"} title={room.playing ? "Pause for everyone" : "Play for everyone"} className="press tap grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-co text-white hover:bg-coink flat:h-11 flat:w-11">
            <Icon name={room.playing ? "pause" : "play"} size={22} className={room.playing ? "[stroke-width:3.4]" : "fill-current"} />
          </button>
          <button type="button" onClick={() => go("seek", place + 10)} aria-label="Forward 10 seconds" title="Forward 10 seconds" className={`${KEY} flat:max-[780px]:hidden`}>
            <Ten on />
          </button>
          <button type="button" onClick={() => void run("watch_skip", { p_item: item.id })} aria-label="Next video for everyone" title="Next video for everyone" className={`${KEY} flat:order-3`}>
            <Icon name="next" size={20} className="fill-current" />
          </button>
        </span>
        <button type="button" onClick={onStop} aria-label="Stop the video for everyone" title="Stop the video for everyone" className={`${KEY} justify-self-end max-[359px]:ml-1 flat:order-3`}>
          <Icon name="stop" size={19} className="fill-current" />
        </button>
      </span>
    </div>
  );
}

/** The video that waits to be opened. */
function UpNext({ label, title }: { label: string; title: string }) {
  return (
    <div className="max-w-[460px]">
      <p className="text-[14px] font-semibold text-co">{label}</p>
      <h2 className="headword mt-1 line-clamp-3 break-words text-[23px] leading-tight md:text-[28px] flat:!text-[20px]">{title}</h2>
    </div>
  );
}

/** A phone held upright, or a small page: one part of the room at a time. The same line as `slim:` in tailwind.config.ts. */
const SLIM = "(max-width: 1023.98px) and (orientation: portrait), (max-width: 1023.98px) and (orientation: landscape) and (min-height: 500.02px)";
/** A phone on its side. The same line as `flat:`. */
const FLAT = "(max-width: 1023.98px) and (orientation: landscape) and (max-height: 500px)";
function useMedia(query: string) {
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const look = () => setOn(m.matches);
    look();
    m.addEventListener("change", look);
    return () => m.removeEventListener("change", look);
  }, [query]);
  return on;
}
/** A wide page shows the dock and the chat together: the duck lives on the dock, Mimo on the message box. */
export const useDesk = () => useMedia("(min-width: 1024px)");

/** The watch room: the video, what comes next, and the chat beside it. The chat is passed in as `children`. */
export function WatchRoomView({ w, me, host, accounts, watching, setWatching, party, last, children }: { /** The newest message in the chat. */ last: number | null; w: Watch; me: string; host: boolean; accounts: Account[]; watching: boolean; setWatching: (v: boolean) => void; party: string; children: React.ReactNode }) {
  /** A phone shows one of these at a time. A wide page always has the screen, with the chat or the list beside it. */
  const [picked, setTab] = useState<"screen" | "chat" | "list">("screen");
  const [status, setStatus] = useState<PlayerStatus>("loading");
  const [rejoin, setRejoin] = useState(0);
  const place = useRef<() => number>(() => 0);
  const [link, setLink] = useState("");
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [removing, setRemoving] = useState<WatchItem | null>(null);
  const { room, current, reload } = w;

  // Leaving the room (another channel or page) ends watching here.
  useEffect(() => () => setWatching(false), [setWatching]);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 6000);
    return () => window.clearTimeout(t);
  }, [note]);

  const call = useCallback(
    async (fn: string, args: Record<string, unknown>): Promise<string | null> => {
      const { error } = await createClient().rpc(fn, args);
      reload();
      return error ? watchError(error.message) : null;
    },
    [reload],
  );
  const run = useCallback(
    async (fn: string, args: Record<string, unknown>) => {
      const problem = await call(fn, args);
      if (problem) setNote({ text: problem, bad: true });
      return !problem;
    },
    [call],
  );
  /** Start a video. While nobody has the video open it waits at the beginning, so the first one misses nothing. */
  async function begin(id: number) {
    const started = await run("watch_play", { p_id: id });
    if (started && !watching && w.screens === 0) await run("watch_control", { p_item: id, p_action: "pause", p_value: null });
  }
  const alone = host && watching && w.screens === 1 && w.watchers[0] === me;
  const itemId = current?.id;
  const { act, serverNow } = w;
  const onAlone = useCallback((seconds: number) => act({ position: seconds, at: new Date(serverNow()).toISOString() }, () => call("watch_control", { p_item: itemId, p_action: "seek", p_value: seconds })), [act, serverNow, call, itemId]);
  const onLength = useCallback((item: number, seconds: number) => void (host && call("watch_length", { p_item: item, p_seconds: seconds })), [host, call]);
  const onEnded = useCallback((item: number) => void call("watch_ended", { p_item: item }), [call]);

  const next = byVotes(
    w.items.filter((i) => i.status === "queued"),
    w.votes,
  );
  // Nothing plays and nothing waits: the screen itself asks for a video.
  const idle = !current && next.length === 0;

  async function suggest(e: React.FormEvent) {
    e.preventDefault();
    if (!link.trim() || adding) return;
    setAdding(true);
    try {
      const r = await fetch("/api/watch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: link, room: party }) });
      const j = (await r.json()) as { ok?: boolean; error?: string; title?: string; id?: number };
      if (j.ok) {
        setLink("");
        // The first video starts at once; the next ones wait in the list.
        if (host && idle && typeof j.id === "number") await begin(j.id);
        else {
          setNote({ text: `Added: ${j.title}`, bad: false });
          reload();
        }
      } else setNote({ text: watchError(j.error), bad: true });
    } catch {
      setNote({ text: watchError(""), bad: true });
    }
    setAdding(false);
  }

  const people = w.watchers.map((id) => accounts.find((a) => a.id === id)).filter((a): a is Account => Boolean(a));
  const played = w.items.filter((i) => i.status === "played" && i.id !== current?.id);
  const live = watching && current && room;
  // An empty room has only a screen and a chat.
  const tabs = !idle || played.length > 0;
  const part = !tabs && picked === "list" ? "chat" : picked;
  const tab = part === "list" ? "list" : "chat";
  const onScreen = part === "screen";
  // YouTube may not play while its player is out of sight, so on a phone the chat and the list close it here. The screen opens it again, in time with everyone.
  const slim = useMedia(SLIM);
  const flat = useMedia(FLAT);
  const seen = !slim || onScreen;
  /** The video in a small window on top of the others, so it stays in sight while the member does something else. */
  const [mini, setMini] = useState<Window | null>(null);
  async function toMini() {
    try {
      const w = await openMini(current?.title ?? "MIMO", () => setMini(null));
      setStatus("loading");
      setMini(w);
    } catch {
      setNote({ text: "Your browser didn’t open the small window.", bad: true });
    }
  }
  // It closes with the video, and with this page.
  const over = !live;
  useEffect(() => {
    if (over) mini?.close();
  }, [over, mini]);
  useEffect(() => () => mini?.close(), [mini]);
  useEffect(() => {
    if (!seen) setStatus("loading");
  }, [seen]);
  // A dot on Chat, when somebody wrote while a phone showed something else.
  const [read, setRead] = useState<number | null>(null);
  useEffect(() => {
    if (last !== null) setRead((x) => (part === "chat" || x === null ? last : x));
  }, [last, part]);
  const fresh = last !== null && read !== null && last > read;
  const parts = [
    { id: "chat", text: "Chat" },
    { id: "list", text: "Videos", count: next.length },
  ] as const;

  const rows = (list: WatchItem[]) =>
    list.map((i) => {
      const old = i.status === "played";
      return (
        <VideoRow
          key={i.id}
          // Only who already watches has asked YouTube for something.
          src={watching ? `https://i.ytimg.com/vi/${i.yt_id}/mqdefault.jpg` : null}
          title={i.title}
          note={old || i.id === current?.id ? i.author : `from ${i.suggested_by === me ? "you" : i.suggested_name}`}
          length={i.duration ? clock(i.duration) : null}
          now={i.id === current?.id}
          old={old}
          onPlay={host && i.id !== current?.id ? () => void begin(i.id) : undefined}
          onRemove={i.id !== current?.id && (host || (i.suggested_by === me && i.status === "queued")) ? () => setRemoving(i) : undefined}
        />
      );
    });
  const add = (
    <div className="w-full">
      <form onSubmit={(e) => void suggest(e)} className="flex items-center gap-1.5 rounded-xl bg-soft p-1.5 ring-co/40 focus-within:ring-2">
        <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" maxLength={400} placeholder="Paste a YouTube link" aria-label="YouTube link" className="min-h-[44px] min-w-0 flex-1 bg-transparent pl-2.5 text-[16px] outline-none placeholder:text-mute" />
        <button type="submit" disabled={!link.trim() || adding} className="press tap min-h-[44px] shrink-0 rounded-xl bg-co px-4 text-[15px] font-semibold text-white disabled:opacity-40">
          {adding ? "Checking…" : "Add"}
        </button>
      </form>
      {note && (
        <p role="status" className={`mt-2 rounded-xl px-3 py-2 text-left text-[14px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
          {note.text}
        </p>
      )}
    </div>
  );
  const quiet = "underline underline-offset-2 hover:text-ink";

  /** What is on the screen: under it on a wide page, in the list on a phone. */
  const playing = live && (
    <div className="min-w-0">
      <h2 className="headword line-clamp-2 break-words text-[18px] leading-tight wide:text-[20px]">{current.title}</h2>
      <p className="mt-0.5 truncate text-[13.5px] text-mute">{current.author}</p>
    </div>
  );
  const player = live && <WatchPlayer item={current} room={room} serverNow={w.serverNow} onStatus={setStatus} onLength={onLength} onEnded={onEnded} rejoin={rejoin} place={place} onAlone={alone ? onAlone : null} />;
  const alert = status === "paused-here" || status === "away" || status === "blocked";
  // What a phone on its side shows under the video, only when there is something to do.
  const tell = alert || status === "tap" || status === "offline";

  return (
    <div className="flex min-h-0 flex-1 flex-col wide:flex-row">
      <Tabs className="wide:hidden" label="Parts of the room" parts={[{ id: "screen", text: "Screen" }, { ...parts[0], dot: fresh }, ...(tabs ? [parts[1]] : [])]} on={part} onPick={setTab} />
      <div className={`${onScreen ? "flex slim:min-h-0 slim:flex-1" : "hidden wide:flex"} flex-col wide:min-h-0 wide:min-w-0 wide:flex-1 wide:shrink`}>
        <div className={live ? "shrink-0 flat:flex flat:min-h-0 flat:flex-1 flat:flex-col" : "flex min-h-0 flex-1 flex-col overflow-y-auto"}>
          {/* The screen. Nothing is ever drawn over YouTube's player. */}
          {live ? (
            <div className="shrink-0 bg-paper flat:grid flat:bg-black flat:flex-1 flat:place-items-center" style={{ "--used": host ? "214px" : "96px", "--flat": host || tell ? "100px" : "46px" } as React.CSSProperties}>
              <div className={`mx-auto aspect-video min-h-[200px] w-full ${mini ? "" : "bg-black"} flat:!min-h-0 wide:w-[min(100%,calc((100dvh_-_64px_-_var(--used))*1.7778))] flat:!w-[min(100%,calc((100dvh_-_var(--flat))*1.7778))]`}>
                {mini ? (
                  <div className="flex h-full min-h-[inherit] flex-col items-center justify-center gap-3 rounded-b-[28px] bg-soft px-4 text-center flat:rounded-none">
                    <Friends scale={3} act="hop" className="max-[359px]:hidden" />
                    <p className="text-[16px] font-semibold">The video is in the small window</p>
                    <button type="button" onClick={() => mini.close()} className="press tap inline-flex h-11 items-center rounded-full bg-paper px-5 text-[14.5px] font-semibold hover:text-co">
                      Bring it back
                    </button>
                    {createPortal(player, mini.document.body)}
                  </div>
                ) : (
                  seen && player
                )}
              </div>
            </div>
          ) : (
            <div className="relative flex flex-1 shrink-0 flex-col items-center justify-center gap-3 px-5 py-8 text-center flat:gap-2 flat:py-3">
              {room && <Friends scale={4} act="hop" className="flat:hidden" />}
              {!room ? (
                <p className="text-[15px] text-mute">Loading…</p>
              ) : current ? (
                <>
                  <UpNext label={room.playing ? "On the screen now" : "Ready to start"} title={current.title} />
                  <button
                    type="button"
                    className="btn btn-primary press min-h-[50px] px-7"
                    onClick={() => {
                      leaveLofi();
                      setStatus("loading");
                      // It waited for the first one.
                      if (host && !room.playing && (w.screens === 0 || room.position < 3)) w.act({ playing: true, at: new Date(w.serverNow()).toISOString() }, () => run("watch_control", { p_item: current.id, p_action: "play", p_value: null }));
                      setWatching(true);
                    }}
                  >
                    <Icon name="play" size={18} />
                    Watch together
                  </button>
                  <p className="max-w-[380px] text-[12px] leading-snug text-mute">
                    YouTube plays the video. By pressing this you agree to the{" "}
                    <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={quiet}>
                      YouTube Terms
                    </a>{" "}
                    and share data with{" "}
                    <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={quiet}>
                      Google
                    </a>
                    .{" "}
                    <Link href="/watch-privacy" className={quiet}>
                      More
                    </Link>
                  </p>
                </>
              ) : idle ? (
                <>
                  <h2 className="headword text-[22px] leading-tight md:text-[32px]">What do you want to watch?</h2>
                  <div className="w-full max-w-[420px]">{add}</div>
                </>
              ) : (
                <>
                  <UpNext label="Up next" title={next[0].title} />
                  {host ? (
                    <button type="button" onClick={() => void begin(next[0].id)} className="btn btn-primary press min-h-[50px] px-7">
                      <Icon name="play" size={18} />
                      Start
                    </button>
                  ) : (
                    <p className="text-[15px] text-mute">The room admin starts it.</p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        {/* What is under the screen. The duck on the dock is never drawn over the player: it stops at the top of this box (data-pal-room). */}
        {current && room && (
          <div data-pal-room className={`relative flex flex-col bg-paper flat:!flex-none ${live ? "min-h-0 flex-1" : "shrink-0"}`}>
            <div className={`flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pt-3 wide:px-6 wide:pt-4 flat:!px-3 flat:!pb-[env(safe-area-inset-bottom)] flat:!pt-0 ${live && tell ? "" : "flat:hidden"}`}>
              {live ? (
                <div className="flex items-start gap-3 flat:hidden">
                  <div className="min-w-0 flex-1">{playing}</div>
                  {/* Who watches, and the way out of it. */}
                  <div className="flex shrink-0 items-center gap-1 rounded-full bg-soft p-1 pl-1.5">
                    <Watching list={people} me={me} />
                    {canMini() && !mini && (
                      <button type="button" onClick={() => void toMini()} aria-label="Small window" title="Small window: it stays on top of your other windows" className="press tap ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-paper hover:text-co">
                        <Icon name="mini" size={19} />
                      </button>
                    )}
                    <button type="button" onClick={() => setWatching(false)} aria-label="Stop watching" title="Stop watching" className="press tap ml-1 inline-flex h-9 min-w-[36px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-paper text-[13.5px] font-semibold hover:text-co sm:px-3">
                      <Icon name="exit" size={17} />
                      <span className="hidden sm:inline">Stop watching</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-center pb-3">
                  <Watching list={people} me={me} />
                </div>
              )}
              {live && (
                <div className={tell ? "flex min-h-[44px] items-center gap-1.5 flat:min-h-[52px]" : "sr-only"}>
                  <p role="status" className={`mr-auto min-w-0 truncate text-[13.5px] font-semibold ${STATUS[status].look}`}>
                    {STATUS[status].text}
                  </p>
                  {(status === "paused-here" || status === "away") && !alone && (
                    <span className="ml-auto flex shrink-0 gap-1.5">
                      {host && (
                        <button
                          type="button"
                          onClick={() => {
                            const to = place.current();
                            w.act({ position: to, at: new Date(w.serverNow()).toISOString() }, () => run("watch_control", { p_item: current.id, p_action: "seek", p_value: to }));
                            setRejoin((n) => n + 1);
                          }}
                          className="press tap min-h-[40px] rounded-xl bg-soft px-2.5 text-[13.5px] font-semibold hover:bg-line"
                        >
                          Bring all here
                        </button>
                      )}
                      <button type="button" onClick={() => setRejoin((n) => n + 1)} className="press tap min-h-[40px] rounded-xl bg-co px-2.5 text-[13.5px] font-semibold text-white">
                        Join the others
                      </button>
                    </span>
                  )}
                  {status === "blocked" && (
                    <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className="ml-auto shrink-0 text-[13.5px] font-semibold text-co underline underline-offset-2">
                      Open it on YouTube
                    </a>
                  )}
                  {tell && (
                    <button type="button" onClick={() => setWatching(false)} aria-label="Stop watching" title="Stop watching" className="tap hidden h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-soft flat:grid">
                      <Icon name="exit" size={18} />
                    </button>
                  )}
                </div>
              )}
            </div>
            {/* Only the room admin has these, always at the bottom. */}
            {host && (
              <div className={`shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] wide:px-6 flat:!px-2 flat:!pb-[max(0.25rem,env(safe-area-inset-bottom))] flat:!pt-1 ${live ? "pt-9 wide:pt-6" : "pt-1"} ${tell || !live ? "flat:hidden" : ""}`}>
                <div className="relative mx-auto max-w-[640px] rounded-[28px] bg-soft px-2 pb-3 pt-2 sm:px-4 flat:max-w-none flat:rounded-[24px] flat:!px-1 flat:!py-0.5">
                  {live && seen && !flat && (
                    <div className="absolute inset-x-6 top-0">
                      <ChatPal who="duck" sent={rejoin} />
                      {/* On a phone the chat is on its own page, so Mimo comes from outside. */}
                      {slim && <ChatPal who="mimo" away />}
                    </div>
                  )}
                  <HostBar item={current} w={w} run={run} onStop={() => setStopping(true)} onMove={() => setRejoin((n) => n + 1)} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className={`relative flex min-h-0 flex-1 flex-col bg-paper wide:w-[380px] wide:flex-none wide:shadow-[-1px_0_0_rgb(var(--ink)/0.08)] flat:!w-[clamp(264px,36%,320px)] ${onScreen ? "slim:hidden" : ""}`}>
        <Tabs className="slim:hidden" label="Watch room" parts={tabs ? parts : [parts[0]]} on={tab} onPick={setTab} />
        <div className={`min-h-0 flex-1 flex-col ${tab === "chat" ? "flex" : "hidden"}`}>{children}</div>
        {tab === "list" && (
          <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
            {!idle && add}
            {(current || !idle) && (
              <section className="mt-3">
                <h3 className="sr-only">Now and next</h3>
                <ul className="flex flex-col gap-0.5">
                  {current && rows([current])}
                  {rows(next)}
                  {next.length === 0 && <li className="py-4 text-center text-[14px] text-mute">Nothing is next. Paste a link to add a video.</li>}
                </ul>
              </section>
            )}
            {played.length > 0 && (
              <section className="mt-5">
                <h3 className="mb-2 px-2 text-[12px] font-bold uppercase tracking-[0.05em] text-mute">Watched before</h3>
                <ul className="flex flex-col gap-0.5">{rows(played.slice(0, 5))}</ul>
              </section>
            )}
          </div>
        )}
      </div>

      {stopping && current && (
        <ConfirmModal
          title="Stop for everyone?"
          text="The video closes on every screen. The list stays."
          confirm="Stop the video"
          onCancel={() => setStopping(false)}
          onConfirm={() => {
            setStopping(false);
            void run("watch_skip", { p_item: current.id, p_stop: true });
          }}
        />
      )}
      {removing && (
        <ConfirmModal
          title="Remove this video?"
          text={removing.title}
          confirm="Remove"
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const id = removing.id;
            setRemoving(null);
            void run("watch_remove", { p_id: id });
          }}
        />
      )}
    </div>
  );
}
