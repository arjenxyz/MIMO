"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { EMOJIS } from "@/lib/chat";
import { createClient } from "@/lib/supabase/client";
import { leaveLofi } from "@/lib/voice/lofi";
import { RATES, byVotes, clock, placeNow, watchError, type WatchItem } from "@/lib/watch";
import type { Watch } from "@/lib/watchRoom";
import { Icon } from "../ui/Icon";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import type { Account } from "./Members";
import { WatchPlayer, type PlayerStatus } from "./WatchPlayer";
import { WordSheet } from "./WordSheet";

const pen = { stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A small cinema in MIMO's pen style: a screen and two seats. */
function ScreenArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 120" className={`text-ink ${className}`} aria-hidden="true">
      <rect x="34" y="8" width="132" height="76" rx="10" className="fill-paper" {...pen} />
      <path d="M88 32v28l25-14Z" className="fill-hl" {...pen} />
      <path d="M22 116v-14a13 13 0 0 1 13-13h20a13 13 0 0 1 13 13v14M132 116v-14a13 13 0 0 1 13-13h20a13 13 0 0 1 13 13v14" className="fill-co" {...pen} />
      <path d="M100 84v12M84 98h32" fill="none" {...pen} />
    </svg>
  );
}

export function Face({ a, size = 28 }: { a: { name: string; avatar: string | null }; size?: number }) {
  const [broken, setBroken] = useState(false);
  return a.avatar && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={a.avatar} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover ring-2 ring-paper" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-hl font-serif font-bold uppercase text-ink ring-2 ring-paper" style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {Array.from(a.name)[0] ?? "?"}
    </span>
  );
}

/** The people with the video open, in a row. */
function Watchers({ list }: { list: Account[] }) {
  if (!list.length) return null;
  const names = list.map((a) => a.name).join(", ");
  return (
    <span className="flex items-center gap-2" title={names} aria-label={`Watching now: ${names}`}>
      <span className="flex -space-x-2" aria-hidden="true">
        {list.slice(0, 5).map((a) => (
          <Face key={a.id} a={a} />
        ))}
      </span>
      <span className="whitespace-nowrap text-[13.5px] text-mute">{list.length} watching</span>
    </span>
  );
}

const STATUS: Record<PlayerStatus, { text: string; look: string }> = {
  loading: { text: "Opening the video…", look: "text-mute" },
  together: { text: "In time with everyone", look: "text-ok" },
  catching: { text: "Catching up…", look: "text-mute" },
  "paused-here": { text: "You paused", look: "text-ink" },
  away: { text: "You moved", look: "text-ink" },
  paused: { text: "Paused for everyone", look: "text-mute" },
  tap: { text: "Press play above", look: "text-ink" },
  blocked: { text: "Can’t play here", look: "text-bad" },
  offline: { text: "No YouTube", look: "text-bad" },
};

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
  const round = "tap grid h-11 min-w-[44px] shrink-0 place-items-center rounded-xl px-2 text-[14px] font-semibold tabular-nums hover:bg-line";
  return (
    <div className="rounded-2xl bg-soft px-2.5 py-2" role="group" aria-label="Controls for everyone">
      <p className="px-1 pb-1 text-[13px] text-mute">These buttons move the video for everyone.</p>
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" onClick={() => go(room.playing ? "pause" : "play")} aria-label={room.playing ? "Pause for everyone" : "Play for everyone"} className="press tap grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-co text-white">
          <Icon name={room.playing ? "pause" : "play"} size={20} />
        </button>
        <button type="button" onClick={() => go("seek", Math.max(0, place - 10))} aria-label="Back 10 seconds" className={round}>
          −10
        </button>
        <button type="button" onClick={() => go("seek", place + 10)} aria-label="Forward 10 seconds" className={round}>
          +10
        </button>
        <label>
          <span className="sr-only">Speed</span>
          <select value={room.rate} onChange={(e) => go("rate", Number(e.target.value))} className="h-11 rounded-xl bg-paper px-1.5 text-[14px] font-semibold text-ink outline-none focus:ring-2 focus:ring-co">
            {RATES.map((r) => (
              <option key={r} value={r}>
                {r}×
              </option>
            ))}
          </select>
        </label>
        <span className="ml-auto flex">
          <button type="button" onClick={() => void run("watch_skip", { p_item: item.id })} aria-label="Next video for everyone" className={`${round} text-co`}>
            Next
          </button>
          <button type="button" onClick={onStop} aria-label="Stop for everyone" title="Stop for everyone" className={`${round} text-bad`}>
            <Icon name="close" size={18} />
          </button>
        </span>
      </div>
      {length ? (
        <div className="flex items-center gap-2.5 px-1 text-[13px] tabular-nums text-mute">
          <span>{clock(drag ?? place)}</span>
          <input
            type="range"
            min={0}
            max={Math.floor(length)}
            step={1}
            value={Math.floor(drag ?? place)}
            onChange={(e) => setDrag(Number(e.target.value))}
            onPointerUp={drop}
            onKeyUp={drop}
            // The finger only scrolled the page over the bar: nothing was chosen.
            onPointerCancel={() => setDrag(null)}
            onBlur={() => setDrag(null)}
            aria-label="Place in the video, for everyone"
            aria-valuetext={clock(drag ?? place)}
            className="h-8 min-w-0 flex-1 accent-[rgb(var(--co))]"
          />
          <span>{clock(length)}</span>
        </div>
      ) : (
        <p className="px-1 pt-1 text-[13px] text-mute">Watch the video too. Then the time bar shows here.</p>
      )}
    </div>
  );
}

/** One video in the list: play it, or take it out. */
function VideoRow({ item, me, host, thumb, onRemove, onPlay }: { item: WatchItem; me: string; host: boolean; thumb: boolean; onRemove: () => void; onPlay: () => void }) {
  const old = item.status === "played";
  const round = "tap grid h-11 w-11 shrink-0 place-items-center rounded-full";
  return (
    <li className="flex items-center gap-2.5 py-1.5">
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://i.ytimg.com/vi/${item.yt_id}/mqdefault.jpg`} alt="" width={80} height={45} loading="lazy" className="h-[45px] w-[80px] shrink-0 rounded-lg bg-soft object-cover" />
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words text-[15px] font-semibold leading-snug">{item.title}</p>
        <p className="truncate text-[13px] text-mute">{old ? item.author : `from ${item.suggested_by === me ? "you" : item.suggested_name}`}</p>
      </div>
      <span className="flex shrink-0">
        {host && (
          <button type="button" onClick={onPlay} aria-label={`${old ? "Play again" : "Play now"}: ${item.title}`} title={old ? "Play again" : "Play now"} className={`${round} text-co hover:bg-co/[0.08]`}>
            <Icon name={old ? "refresh" : "play"} size={19} />
          </button>
        )}
        {(host || (item.suggested_by === me && item.status === "queued")) && (
          <button type="button" onClick={onRemove} aria-label={`Remove: ${item.title}`} title="Remove" className={`${round} text-mute hover:bg-badbg hover:text-bad`}>
            <Icon name="trash" size={18} />
          </button>
        )}
      </span>
    </li>
  );
}

function WordsModal({ item, onSave, onClose }: { item: WatchItem; onSave: (words: string[]) => Promise<string | null>; onClose: () => void }) {
  const [text, setText] = useState(item.words.join(", "));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal onClose={onClose} labelledBy="watch-words" width={440}>
      <ModalHead id="watch-words" title="Words to listen for" onClose={onClose} note={item.title} />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(await onSave(text.split(",")));
          setBusy(false);
        }}
        className="flex flex-col gap-3"
      >
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-semibold">Up to 8 words, with commas</span>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={340} placeholder="brave, journey, island" className="min-h-[46px] rounded-xl border-2 border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co" />
        </label>
        <p className="text-[13.5px] text-mute">They show under the video. A tap opens the dictionary card.</p>
        {err && (
          <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
            {err}
          </p>
        )}
        <button type="submit" disabled={busy} className="press tap min-h-[46px] self-end rounded-xl bg-co px-5 font-semibold text-white disabled:opacity-50">
          Save words
        </button>
      </form>
    </Modal>
  );
}

/** The watch room: the video, what comes next, and the chat beside it. The chat is passed in as `children`. */
export function WatchRoomView({ w, me, host, accounts, watching, setWatching, party, children }: { w: Watch; me: string; host: boolean; accounts: Account[]; watching: boolean; setWatching: (v: boolean) => void; party: string; children: React.ReactNode }) {
  const [picked, setTab] = useState<"chat" | "list">("chat");
  const [status, setStatus] = useState<PlayerStatus>("loading");
  const [rejoin, setRejoin] = useState(0);
  const place = useRef<() => number>(() => 0);
  const [link, setLink] = useState("");
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [wordsFor, setWordsFor] = useState<WatchItem | null>(null);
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
  const onAlone = useCallback(
    (seconds: number) => act({ position: seconds, at: new Date(serverNow()).toISOString() }, () => call("watch_control", { p_item: itemId, p_action: "seek", p_value: seconds })),
    [act, serverNow, call, itemId],
  );
  const onLength = useCallback((item: number, seconds: number) => void (host && call("watch_length", { p_item: item, p_seconds: seconds })), [host, call]);
  const onEnded = useCallback((item: number) => void call("watch_ended", { p_item: item }), [call]);

  const next = byVotes(w.items.filter((i) => i.status === "queued"), w.votes);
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
  const nameOf = (id: string) => (id === me ? "You" : (accounts.find((a) => a.id === id)?.name ?? "Someone"));
  const played = w.items.filter((i) => i.status === "played" && i.id !== current?.id);
  const live = watching && current && room;
  // An empty room has only a screen and a chat.
  const tabs = !idle || played.length > 0;
  const tab = tabs ? picked : "chat";

  const rows = (list: WatchItem[]) => (
    <ul>
      {list.map((i) => (
        <VideoRow key={i.id} item={i} me={me} host={host} thumb={watching} onRemove={() => setRemoving(i)} onPlay={() => void begin(i.id)} />
      ))}
    </ul>
  );
  const add = (
    <div className="w-full">
      <form onSubmit={(e) => void suggest(e)} className="flex items-center gap-1.5 rounded-2xl bg-soft p-1.5 ring-co/40 focus-within:ring-2">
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
  const legal = "underline underline-offset-2 hover:text-ink";

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className={`flex min-w-0 flex-col lg:min-h-0 lg:flex-1 ${tab === "list" ? "min-h-0 flex-1" : "shrink-0 lg:shrink"}`}>
        {/* The screen. Nothing is ever drawn over YouTube's player. */}
        {live ? (
          <div className="flex shrink-0 justify-center bg-ink">
            <div className="aspect-video min-h-[200px] w-full lg:max-h-[54dvh] lg:w-auto lg:min-w-[60%] lg:max-w-full lg:flex-1">
              <WatchPlayer item={current} room={room} serverNow={w.serverNow} onStatus={setStatus} onLength={onLength} onEnded={onEnded} rejoin={rejoin} place={place} onAlone={alone ? onAlone : null} />
            </div>
          </div>
        ) : (
          <div className={`flex shrink-0 flex-col items-center justify-center gap-2.5 px-5 py-6 text-center ${tabs ? "bg-soft/60 md:py-10" : "lg:flex-1"}`}>
            <ScreenArt className={current ? "w-[96px] md:w-[150px]" : "w-[120px] md:w-[180px]"} />
            {!room ? (
              <p className="text-[15px] text-mute">Loading…</p>
            ) : current ? (
              <>
                <h2 className="headword line-clamp-2 max-w-[560px] break-words text-[21px] leading-tight md:text-[27px]">{current.title}</h2>
                <Watchers list={people} />
                <button
                  type="button"
                  onClick={() => {
                    leaveLofi();
                    setStatus("loading");
                    // It waited for the first one.
                    if (host && !room.playing && (w.screens === 0 || room.position < 3)) w.act({ playing: true, at: new Date(w.serverNow()).toISOString() }, () => run("watch_control", { p_item: current.id, p_action: "play", p_value: null }));
                    setWatching(true);
                  }}
                  className="btn btn-primary press min-h-[50px] px-6 text-[16.5px]"
                >
                  <Icon name="play" size={18} />
                  Watch together
                </button>
                <p className="max-w-[400px] text-[12.5px] leading-snug text-mute">
                  YouTube plays the video. By pressing this you agree to the{" "}
                  <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={legal}>
                    YouTube Terms
                  </a>{" "}
                  and share data with{" "}
                  <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={legal}>
                    Google
                  </a>
                  .{" "}
                  <Link href="/watch-privacy" className={legal}>
                    More
                  </Link>
                </p>
              </>
            ) : idle ? (
              <>
                <h2 className="headword text-[22px] leading-tight md:text-[28px]">What do you want to watch?</h2>
                <div className="w-full max-w-[420px]">{add}</div>
              </>
            ) : (
              <>
                <p className="text-[14px] text-mute">Up next</p>
                <h2 className="headword -mt-1.5 line-clamp-2 max-w-[560px] break-words text-[21px] leading-tight md:text-[27px]">{next[0].title}</h2>
                {host ? (
                  <button type="button" onClick={() => void begin(next[0].id)} className="btn btn-primary press min-h-[50px] px-6 text-[16.5px]">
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

        {live && (
          <div className="shrink-0 px-3 pt-1.5 md:px-5">
            {/* One row of one height, whatever it says: nothing below may move under a finger. */}
            <div className="flex h-11 items-center gap-1.5">
              {status === "paused-here" || status === "away" || status === "blocked" ? null : (
                <span className="flex shrink-0" role="group" aria-label="Quick reactions">
                  {EMOJIS.slice(0, 5).map((e) => (
                    <button key={e} type="button" onClick={() => w.cheer(e)} aria-label={`Send ${e}`} className="press tap grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[20px] hover:bg-soft">
                      {e}
                    </button>
                  ))}
                </span>
              )}
              <p role="status" className={status === "together" ? "sr-only" : `min-w-0 truncate text-[13.5px] font-semibold ${status === "paused-here" || status === "away" || status === "blocked" ? "" : "ml-auto"} ${STATUS[status].look}`}>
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
                      className="press tap min-h-[38px] rounded-xl bg-soft px-2.5 text-[13.5px] font-semibold hover:bg-line"
                    >
                      Bring all here
                    </button>
                  )}
                  <button type="button" onClick={() => setRejoin((n) => n + 1)} className="press tap min-h-[38px] rounded-xl bg-co px-2.5 text-[13.5px] font-semibold text-white">
                    Join the others
                  </button>
                </span>
              )}
              {status === "blocked" && (
                <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className="ml-auto text-[13.5px] font-semibold text-co underline underline-offset-2">
                  Open it on YouTube
                </a>
              )}
              {/* A reaction takes the place of the faces for a moment. */}
              {status === "together" && (
                <span className="ml-auto flex min-w-0 justify-end overflow-hidden pl-2">
                  {w.cheers.length ? (
                    w.cheers.slice(-1).map((c) => (
                      <span key={c.id} className="pop-in inline-flex h-8 min-w-0 items-center gap-1 rounded-full bg-hl px-2.5 text-[13px] font-semibold text-ink motion-reduce:animate-none">
                        <span className="text-[17px] leading-none">{c.emoji}</span>
                        <span className="truncate">{nameOf(c.user)}</span>
                      </span>
                    ))
                  ) : (
                    <Watchers list={people} />
                  )}
                </span>
              )}
            </div>
          </div>
        )}

        {tabs && (
          <div role="tablist" aria-label="Watch room" className="mx-3 mb-1 mt-1.5 grid shrink-0 grid-cols-2 gap-1 rounded-2xl bg-ink/[0.05] p-1 lg:hidden">
            {(["chat", "list"] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`tap min-h-[40px] rounded-xl text-[14.5px] font-semibold ${tab === t ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute"}`}>
                {t === "chat" ? "Chat" : `Videos${next.length ? ` (${next.length})` : ""}`}
              </button>
            ))}
          </div>
        )}

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 md:px-5 ${tabs ? "lg:block" : ""} ${tab === "list" ? "" : "hidden"}`}>
          {live && (
            <div className="mb-3">
              <h2 className="headword break-words text-[19px] leading-tight md:text-[22px]">{current.title}</h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[14px] text-mute">
                <span className="hidden min-w-0 truncate sm:inline">{current.author}</span>
                <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className="tap font-semibold text-co hover:underline">
                  On YouTube
                </a>
                {host && (
                  <button type="button" onClick={() => setWordsFor(current)} className="tap font-semibold text-co hover:underline">
                    {current.words.length ? "Change words" : "Add words"}
                  </button>
                )}
                <button type="button" onClick={() => setWatching(false)} className="tap font-semibold text-co hover:underline">
                  Stop watching
                </button>
              </p>
              {current.words.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {current.words.map((x) => (
                    <button key={x} type="button" onClick={() => setWord(x)} className="tap min-h-[36px] rounded-full bg-hl/60 px-3 text-[15px] font-semibold hover:bg-hl">
                      {x}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {host && current && room && (
            <div className="mb-4">
              <HostBar item={current} w={w} run={run} onStop={() => setStopping(true)} onMove={() => setRejoin((n) => n + 1)} />
            </div>
          )}

          {!idle && add}
          {next.length > 0 && (
            <section className="mt-4">
              <h3 className="text-[15px] font-bold">Up next</h3>
              {rows(next)}
            </section>
          )}
          {played.length > 0 && (
            <section className="mt-4">
              <h3 className="text-[15px] font-bold">Watched before</h3>
              {rows(played.slice(0, 5))}
            </section>
          )}
          <p className="mt-5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-mute">
            Played by YouTube
            <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={legal}>
              YouTube Terms
            </a>
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={legal}>
              Google Privacy
            </a>
            <Link href="/watch-privacy" className={legal}>
              What MIMO keeps
            </Link>
          </p>
        </div>
      </div>

      <div className={`relative min-h-0 flex-1 flex-col lg:flex lg:w-[370px] lg:flex-none lg:shadow-[-1px_0_0_rgb(var(--ink)/0.07)] ${tab === "chat" ? "flex" : "hidden"}`}>{children}</div>

      {word && <WordSheet key={word} word={word} onClose={() => setWord(null)} />}
      {wordsFor && (
        <WordsModal
          item={wordsFor}
          onClose={() => setWordsFor(null)}
          onSave={async (words) => {
            const problem = await call("watch_words", { p_id: wordsFor.id, p_words: words });
            if (!problem) setWordsFor(null);
            return problem;
          }}
        />
      )}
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
