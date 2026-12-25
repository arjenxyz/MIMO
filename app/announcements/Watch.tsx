"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { EMOJIS } from "@/lib/chat";
import { createClient } from "@/lib/supabase/client";
import { leaveLofi } from "@/lib/voice/lofi";
import { RATES, byVotes, clock, placeNow, watchError, type WatchItem } from "@/lib/watch";
import type { Cheer, Watch } from "@/lib/watchRoom";
import { Icon } from "../ui/Icon";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import type { Account } from "./Members";
import { Cinema, Seat } from "./Cinema";
import { WatchPlayer, type PlayerStatus } from "./WatchPlayer";
import { WordSheet } from "./WordSheet";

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

/** The people with the video open, in their seats. A reaction pops up over the one who sent it. */
function Seats({ list, cheers, me }: { list: Account[]; cheers: Cheer[]; me: string }) {
  const names = list.map((a) => (a.id === me ? "You" : a.name)).join(", ");
  const shown = list.slice(0, 9);
  return (
    <div role="group" aria-label={list.length ? `Watching now: ${names}` : "Nobody is watching yet"} className="flex min-w-0 flex-1 gap-1 overflow-hidden">
      {shown.map((a) => {
        const c = cheers.filter((x) => x.user === a.id).at(-1);
        return (
          <Seat key={a.id} title={a.id === me ? "You" : a.name}>
            {c ? (
              <span key={c.id} className="pop-in text-[28px] leading-[34px] motion-reduce:animate-none">
                {c.emoji}
              </span>
            ) : (
              <Face a={a} size={34} />
            )}
          </Seat>
        );
      })}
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
  /** On a phone the smaller buttons wait behind one. */
  const [more, setMore] = useState(false);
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
  const round = "tap grid h-10 min-w-[40px] shrink-0 place-items-center rounded-xl px-1.5 text-[14px] font-semibold tabular-nums hover:bg-soft";
  return (
    <div className="flex flex-wrap items-center gap-x-1.5" role="group" aria-label="Controls for everyone">
      <button type="button" onClick={() => go(room.playing ? "pause" : "play")} aria-label={room.playing ? "Pause for everyone" : "Play for everyone"} title={room.playing ? "Pause for everyone" : "Play for everyone"} className="press tap grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-hl text-[#15171e]">
        <Icon name={room.playing ? "pause" : "play"} size={19} />
      </button>
      {length ? (
        <span className="flex min-w-[150px] flex-1 items-center gap-2 px-1 text-[12.5px] tabular-nums text-mute">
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
            className="h-8 min-w-0 flex-1 accent-[rgb(var(--hl))]"
          />
          <span className="whitespace-nowrap">
            {clock(drag ?? place)} / {clock(length)}
          </span>
        </span>
      ) : (
        <span className="min-w-[150px] flex-1 px-1 text-[13px] text-mute">Watch too, to see the time</span>
      )}
      <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-label="More controls" className={`${round} md:hidden`}>
        <Icon name="more" size={18} />
      </button>
      <span className={`${more ? "flex" : "hidden"} w-full items-center gap-1 md:flex md:w-auto`}>
        <button type="button" onClick={() => go("seek", Math.max(0, place - 10))} aria-label="Back 10 seconds" title="Back 10 seconds" className={round}>
          −10
        </button>
        <button type="button" onClick={() => go("seek", place + 10)} aria-label="Forward 10 seconds" title="Forward 10 seconds" className={round}>
          +10
        </button>
        <label>
          <span className="sr-only">Speed</span>
          <select value={room.rate} onChange={(e) => go("rate", Number(e.target.value))} className="h-10 rounded-xl bg-soft px-1.5 text-[14px] font-semibold text-ink outline-none focus:ring-2 focus:ring-co">
            {RATES.map((r) => (
              <option key={r} value={r}>
                {r}×
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => void run("watch_skip", { p_item: item.id })} aria-label="Next video for everyone" title="Next video for everyone" className={`${round} ml-auto md:ml-0`}>
          Next
        </button>
        <button type="button" onClick={onStop} aria-label="Stop for everyone" title="Stop for everyone" className={`${round} text-bad`}>
          Stop
        </button>
      </span>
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
  const quiet = "underline underline-offset-2 hover:text-ink";

  /** What is on the screen: under it on a wide page, in the list on a phone. */
  const playing = live && (
    <div className="min-w-0">
      <h2 className="headword line-clamp-2 break-words text-[18px] leading-tight lg:line-clamp-1 lg:text-[20px]">{current.title}</h2>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-3.5 text-[13.5px] text-mute">
        <span className="max-w-[180px] truncate">{current.author}</span>
        <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className="tap py-1 font-semibold text-co hover:underline">
          On YouTube
        </a>
        {host && (
          <button type="button" onClick={() => setWordsFor(current)} className="tap py-1 font-semibold text-co hover:underline">
            {current.words.length ? "Change words" : "Add words"}
          </button>
        )}
        <button type="button" onClick={() => setWatching(false)} className="tap py-1 font-semibold text-co hover:underline">
          Stop watching
        </button>
      </p>
      {current.words.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {current.words.map((x) => (
            <button key={x} type="button" onClick={() => setWord(x)} className="tap min-h-[34px] rounded-full bg-hl px-3 text-[14.5px] font-semibold text-[#15171e] hover:brightness-95">
              {x}
            </button>
          ))}
        </div>
      )}
    </div>
  );
  const alert = status === "paused-here" || status === "away" || status === "blocked";

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <Cinema curtains={!live} className="flex shrink-0 flex-col lg:min-h-0 lg:min-w-0 lg:flex-1 lg:shrink">
        {/* The screen. Nothing is ever drawn over YouTube's player. */}
        {live ? (
          <div className="shrink-0 lg:grid lg:min-h-[220px] lg:flex-1 lg:shrink lg:place-items-center lg:[container-type:size]">
            <div className="aspect-video min-h-[200px] w-full bg-black lg:w-[min(100cqw,177.78cqh)]">
              <WatchPlayer item={current} room={room} serverNow={w.serverNow} onStatus={setStatus} onLength={onLength} onEnded={onEnded} rejoin={rejoin} place={place} onAlone={alone ? onAlone : null} />
            </div>
          </div>
        ) : (
          <div className="relative flex min-h-[230px] flex-col items-center justify-center gap-3 px-12 pb-5 pt-12 text-center lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {!room ? (
              <p className="text-[15px] text-mute">Loading…</p>
            ) : current ? (
              <>
                <p className="text-[14px] text-mute">{room.playing ? "On the screen now" : "Ready to start"}</p>
                <h2 className="headword -mt-2 line-clamp-2 max-w-[560px] break-words text-[21px] leading-tight md:text-[30px]">{current.title}</h2>
                <button
                  type="button"
                  onClick={() => {
                    leaveLofi();
                    setStatus("loading");
                    // It waited for the first one.
                    if (host && !room.playing && (w.screens === 0 || room.position < 3)) w.act({ playing: true, at: new Date(w.serverNow()).toISOString() }, () => run("watch_control", { p_item: current.id, p_action: "play", p_value: null }));
                    setWatching(true);
                  }}
                  className="btn btn-hl press min-h-[50px] px-6 text-[16.5px]"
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
                <p className="text-[14px] text-mute">Up next</p>
                <h2 className="headword -mt-2 line-clamp-2 max-w-[560px] break-words text-[21px] leading-tight md:text-[30px]">{next[0].title}</h2>
                {host ? (
                  <button type="button" onClick={() => void begin(next[0].id)} className="btn btn-hl press min-h-[50px] px-6 text-[16.5px]">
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

        {current && room && (
          <div className={`relative flex shrink-0 flex-col gap-2 bg-paper px-3 pt-2 lg:px-6 lg:pb-0 lg:pt-3 ${live || people.length ? "" : "pb-2"}`}>
            {playing && <div className="hidden lg:block">{playing}</div>}
            {host && <HostBar item={current} w={w} run={run} onStop={() => setStopping(true)} onMove={() => setRejoin((n) => n + 1)} />}
            {/* One row of one height, whatever it says: nothing below may move under a finger. */}
            <div className={`h-[54px] items-end gap-2 ${live || people.length ? "flex" : "hidden lg:flex"}`}>
              {!(live && alert) && <Seats list={people} cheers={w.cheers} me={me} />}
              {live && (
                <div className={`mb-1.5 flex items-center gap-1.5 ${alert ? "min-w-0 flex-1" : "shrink-0"}`}>
                  <p role="status" className={status === "together" ? "sr-only" : `min-w-0 truncate text-[13.5px] font-semibold ${STATUS[status].look}`}>
                    {STATUS[status].text}
                  </p>
                  {status === "together" && (
                    <span className="flex shrink-0" role="group" aria-label="Quick reactions">
                      {EMOJIS.slice(0, 5).map((e) => (
                        <button key={e} type="button" onClick={() => w.cheer(e)} aria-label={`Send ${e}`} className="press tap grid h-10 w-9 shrink-0 place-items-center rounded-xl text-[20px] hover:bg-soft md:w-10">
                          {e}
                        </button>
                      ))}
                    </span>
                  )}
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
                      <button type="button" onClick={() => setRejoin((n) => n + 1)} className="press tap min-h-[40px] rounded-xl bg-hl px-2.5 text-[13.5px] font-semibold text-[#15171e]">
                        Join the others
                      </button>
                    </span>
                  )}
                  {status === "blocked" && (
                    <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className="ml-auto shrink-0 text-[13.5px] font-semibold text-co underline underline-offset-2">
                      Open it on YouTube
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Cinema>

      <div className="relative flex min-h-0 flex-1 flex-col bg-paper lg:w-[370px] lg:flex-none lg:shadow-[-1px_0_0_rgb(var(--ink)/0.07)]">
        {tabs && (
          <div role="tablist" aria-label="Watch room" className="flex shrink-0 gap-5 px-4 shadow-[0_1px_0_rgb(var(--ink)/0.07)]">
            {(["chat", "list"] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`tap min-h-[44px] border-b-[3px] text-[15px] font-semibold ${tab === t ? "border-co text-ink" : "border-transparent text-mute hover:text-ink"}`}>
                {t === "chat" ? "Chat" : `Videos${next.length ? ` · ${next.length}` : ""}`}
              </button>
            ))}
          </div>
        )}
        <div className={`min-h-0 flex-1 flex-col ${tab === "chat" ? "flex" : "hidden"}`}>{children}</div>
        {tab === "list" && (
          <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
            {playing && <div className="mb-4 lg:hidden">{playing}</div>}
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
      </div>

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
