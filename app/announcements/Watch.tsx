"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { leaveLofi } from "@/lib/voice/lofi";
import { RATES, byVotes, clock, placeNow, watchError, type WatchItem } from "@/lib/watch";
import type { Watch } from "@/lib/watchRoom";
import { Icon } from "../ui/Icon";
import { ConfirmModal } from "../ui/Modal";
import type { Account } from "./Members";
import { Cinema, Film, Foyer, Frame, GoldButton, PixelKey, PixelSeek, PixelSpeed, Seat, Sign, Ticket } from "./Cinema";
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

/** The people with the video open, in their seats. */
function Seats({ list, me }: { list: Account[]; me: string }) {
  const names = list.map((a) => (a.id === me ? "You" : a.name)).join(", ");
  const shown = list.slice(0, 9);
  return (
    <div role="group" aria-label={list.length ? `Watching now: ${names}` : "Nobody is watching yet"} className="flex min-w-0 flex-1 gap-1 overflow-hidden">
      {shown.map((a) => (
        <Seat key={a.id} title={a.id === me ? "You" : a.name}>
          <Face a={a} size={34} />
        </Seat>
      ))}
      {list.length > shown.length && <span className="self-center whitespace-nowrap px-1 text-[13.5px] font-semibold text-mute">+{list.length - shown.length}</span>}
      {Array.from({ length: Math.max(0, 6 - list.length) }, (_, i) => (
        <Seat key={i} />
      ))}
    </div>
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
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 xl:flex-nowrap xl:gap-x-3" role="group" aria-label="Controls for everyone">
      <span className="order-first flex w-full items-center gap-2.5 text-[13px] font-semibold tabular-nums xl:order-none xl:w-auto xl:min-w-0 xl:flex-1">
        {length ? (
          <>
            <span className="min-w-[34px]">{clock(at)}</span>
            <PixelSeek share={at / length}>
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
                className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
              />
            </PixelSeek>
            <span className="min-w-[34px] text-right text-mute">{clock(length)}</span>
          </>
        ) : (
          <span className="py-2 font-normal text-mute">Watch too, to see the time</span>
        )}
      </span>
      <span className="flex items-center gap-1.5 xl:order-first">
        <PixelKey label="Back 10 seconds" onClick={() => go("seek", Math.max(0, place - 10))}>
          −10
        </PixelKey>
        <PixelKey gold icon={room.playing ? "pause" : "play"} label={room.playing ? "Pause for everyone" : "Play for everyone"} onClick={() => go(room.playing ? "pause" : "play")} />
        <PixelKey label="Forward 10 seconds" onClick={() => go("seek", place + 10)}>
          +10
        </PixelKey>
      </span>
      <span className="ml-auto flex items-center gap-1.5 xl:ml-0">
        <PixelSpeed value={room.rate} rates={RATES} onPick={(r) => go("rate", r)} />
        <PixelKey icon="next" label="Next video for everyone" onClick={() => void run("watch_skip", { p_item: item.id })} />
        <PixelKey icon="stop" label="Stop the video for everyone" onClick={onStop} />
      </span>
    </div>
  );
}

/** The watch room: the video, what comes next, and the chat beside it. The chat is passed in as `children`. */
export function WatchRoomView({ w, me, host, accounts, watching, setWatching, party, last, onFull, children }: { /** The newest message in the chat. */ last: number | null; /** On a phone the chat or the list has the whole page, with the video over it. */ onFull: (full: boolean) => void; w: Watch; me: string; host: boolean; accounts: Account[]; watching: boolean; setWatching: (v: boolean) => void; party: string; children: React.ReactNode }) {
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
  const full = Boolean(live) && !onScreen;
  useEffect(() => onFull(full), [full, onFull]);
  // A dot on Chat, when somebody wrote while a phone showed something else.
  const [seen, setSeen] = useState<number | null>(null);
  useEffect(() => {
    if (last !== null) setSeen((x) => (part === "chat" || x === null ? last : x));
  }, [last, part]);
  const fresh = last !== null && seen !== null && last > seen;
  const parts = [
    { id: "chat", text: "Chat", icon: "chat" },
    { id: "list", text: "Videos", icon: "film", count: next.length },
  ] as const;

  const film = (list: WatchItem[]) =>
    list.map((i) => {
      const old = i.status === "played";
      return (
        <Frame
          key={i.id}
          id={i.id}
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
      <form onSubmit={(e) => void suggest(e)} className="flex items-center gap-1.5 rounded-md bg-soft p-1.5 ring-co/40 focus-within:ring-2">
        <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" maxLength={400} placeholder="Paste a YouTube link" aria-label="YouTube link" className="min-h-[44px] min-w-0 flex-1 bg-transparent pl-2.5 text-[16px] outline-none placeholder:text-mute" />
        <button type="submit" disabled={!link.trim() || adding} className="press tap min-h-[44px] shrink-0 rounded-md bg-[#ffcf6e] px-4 text-[15px] font-bold text-[#3a1a12] hover:bg-[#ffe08a] disabled:opacity-40">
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
      <h2 className="headword line-clamp-2 break-words text-[18px] leading-tight lg:line-clamp-1 lg:text-[20px]">{current.title}</h2>
      <p className="mt-0.5 truncate text-[13.5px] text-mute">{current.author}</p>
    </div>
  );
  const alert = status === "paused-here" || status === "away" || status === "blocked";
  // What a phone shows between the video and the chat, only when there is something to do.
  const tell = alert || status === "tap" || status === "offline";

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <Sign className={`lg:hidden ${full ? "max-md:pt-[calc(0.25rem+env(safe-area-inset-top))]" : ""}`} label="Parts of the room" parts={[{ id: "screen", text: "Screen", icon: "screen" }, { ...parts[0], dot: fresh }, ...(tabs ? [parts[1]] : [])]} on={part} onPick={setTab} />
      {!live && !onScreen && (current || next[0]) && (
        <button type="button" onClick={() => setTab("screen")} className="tap flex min-h-[48px] shrink-0 items-center gap-3 bg-[#fff3d6] px-4 text-left text-[#3a1a12] lg:hidden">
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
            <span className="font-bold text-[#a8223a]">{current ? "On the screen" : "Up next"}</span> {(current ?? next[0]).title}
          </span>
          <span className="shrink-0 text-[14px] font-bold underline underline-offset-2">Go watch</span>
        </button>
      )}
      <Cinema curtains={!live} className={`${onScreen ? "flex max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto" : live ? "flex shrink-0" : "hidden lg:flex"} flex-col lg:min-h-0 lg:min-w-0 lg:flex-1 lg:shrink`}>
        {/* The screen. Nothing is ever drawn over YouTube's player. */}
        {live ? (
          <div className="shrink-0 lg:grid lg:min-h-[220px] lg:flex-1 lg:shrink lg:place-items-center lg:[container-type:size]">
            <div className="aspect-video min-h-[200px] w-full bg-black lg:w-[min(100cqw,177.78cqh)]">
              <WatchPlayer item={current} room={room} serverNow={w.serverNow} onStatus={setStatus} onLength={onLength} onEnded={onEnded} rejoin={rejoin} place={place} onAlone={alone ? onAlone : null} />
            </div>
          </div>
        ) : (
          <div className="relative flex flex-1 shrink-0 flex-col items-center justify-center gap-3 px-12 pb-5 pt-12 text-center lg:min-h-0 lg:shrink lg:overflow-y-auto">
            {!room ? (
              <p className="text-[15px] text-mute">Loading…</p>
            ) : current ? (
              <>
                <Ticket label={room.playing ? "On the screen now" : "Ready to start"} title={current.title} />
                <GoldButton
                  icon
                  type="button"
                  onClick={() => {
                    leaveLofi();
                    setStatus("loading");
                    // It waited for the first one.
                    if (host && !room.playing && (w.screens === 0 || room.position < 3)) w.act({ playing: true, at: new Date(w.serverNow()).toISOString() }, () => run("watch_control", { p_item: current.id, p_action: "play", p_value: null }));
                    setWatching(true);
                    setTab((t) => (t === "screen" ? "chat" : t));
                  }}
                >
                  Watch together
                </GoldButton>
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
                <Ticket label="Up next" title={next[0].title} />
                {host ? (
                  <GoldButton icon type="button" onClick={() => void begin(next[0].id)}>
                    Start
                  </GoldButton>
                ) : (
                  <p className="text-[15px] text-mute">The room admin starts it.</p>
                )}
              </>
            )}
          </div>
        )}

        {current && room && (
          <div className={`relative flex flex-col gap-2 bg-paper px-3 lg:shrink-0 lg:px-6 lg:pb-0 lg:pt-3 ${onScreen ? "pt-3 max-lg:shrink-0" : tell && live ? "py-1.5" : "max-lg:hidden"} ${onScreen && live ? "max-lg:flex-1" : ""}`}>
            {playing && <div className={onScreen ? "" : "hidden lg:block"}>{playing}</div>}
            {host && (
              <div className={onScreen ? "" : "hidden lg:block"}>
                <HostBar item={current} w={w} run={run} onStop={() => setStopping(true)} onMove={() => setRejoin((n) => n + 1)} />
              </div>
            )}
            {/* One row of one height, whatever it says: nothing below may move under a finger. */}
            <div className={`flex items-end gap-2 lg:h-[54px] ${onScreen ? "h-[54px] max-lg:mt-auto" : "h-11"}`}>
              {!(live && alert) && (
                <span className={`min-w-0 flex-1 lg:flex ${onScreen ? "flex" : "hidden"}`}>
                  <Seats list={people} me={me} />
                </span>
              )}
              {live && (
                <div className={`flex items-center gap-1.5 ${onScreen ? "mb-1.5" : "lg:mb-1.5"} ${alert || !onScreen ? "min-w-0 flex-1 lg:flex-initial" : "shrink-0"} ${alert ? "lg:flex-1" : ""}`}>
                  <p role="status" className={`${status === "together" ? "sr-only" : "mr-auto"} min-w-0 truncate text-[13.5px] font-semibold ${STATUS[status].look}`}>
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
                          className="press tap min-h-[40px] rounded-md bg-soft px-2.5 text-[13.5px] font-semibold hover:bg-line"
                        >
                          Bring all here
                        </button>
                      )}
                      <button type="button" onClick={() => setRejoin((n) => n + 1)} className="press tap min-h-[40px] rounded-md bg-[#ffcf6e] px-2.5 text-[13.5px] font-bold text-[#3a1a12] hover:bg-[#ffe08a]">
                        Join the others
                      </button>
                    </span>
                  )}
                  {status === "blocked" && (
                    <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className="ml-auto shrink-0 text-[13.5px] font-semibold text-co underline underline-offset-2">
                      Open it on YouTube
                    </a>
                  )}
                  <button type="button" onClick={() => setWatching(false)} aria-label="Stop watching" title="Stop watching" className="tap inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[13.5px] font-semibold text-mute hover:bg-soft hover:text-ink">
                    <Icon name="exit" size={18} />
                    <span className="hidden sm:inline">Stop watching</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Cinema>

      <Foyer className={onScreen ? "max-lg:hidden" : ""}>
        <Sign className="max-lg:hidden" label="Watch room" parts={tabs ? parts : [parts[0]]} on={tab} onPick={setTab} />
        <div className={`min-h-0 flex-1 flex-col ${tab === "chat" ? "flex" : "hidden"}`}>{children}</div>
        {tab === "list" && (
          <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
            {!idle && add}
            {(current || !idle) && (
              <section className="mt-3">
                <h3 className="sr-only">Now and next</h3>
                <Film>
                  {current && film([current])}
                  {film(next)}
                  {next.length === 0 && <li className="py-4 text-center text-[14px] text-mute">Nothing is next. Paste a link to add a video.</li>}
                </Film>
              </section>
            )}
            {played.length > 0 && (
              <section className="mt-5">
                <h3 className="mb-2 font-show text-[16px] font-bold">Watched before</h3>
                <Film>{film(played.slice(0, 5))}</Film>
              </section>
            )}
            <p className="mt-5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-mute">
              Played by YouTube
              <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={quiet}>
                YouTube Terms
              </a>
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={quiet}>
                Google Privacy
              </a>
              <Link href="/watch-privacy" className={quiet}>
                What MIMO keeps
              </Link>
            </p>
          </div>
        )}
      </Foyer>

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
