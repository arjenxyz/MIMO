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

/** The looks of the room: thin lines, quiet buttons, one blue one. */
const edge = "shadow-[inset_0_0_0_1px_rgb(var(--ink)/0.13)]";
const tool = "tap grid h-9 min-w-[36px] shrink-0 place-items-center rounded-lg px-1.5 text-[13px] font-semibold tabular-nums text-mute hover:bg-ink/[0.06] hover:text-ink max-md:h-11 max-md:min-w-[40px]";
const chip = `tap inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-mute hover:bg-ink/[0.04] hover:text-ink max-md:h-10 ${edge}`;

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
          <Face key={a.id} a={a} size={24} />
        ))}
      </span>
      <span className="whitespace-nowrap text-[13px]">{list.length} watching</span>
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
  const at = drag ?? place;
  return (
    <div className="shrink-0 px-3 shadow-[0_1px_0_rgb(var(--ink)/0.08)] md:px-4" role="group" aria-label="Controls for everyone">
      {length ? (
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
          style={{ ["--p" as string]: `${Math.min(100, (Math.floor(at) / Math.max(1, Math.floor(length))) * 100)}%` }}
          className="seek mt-1 block h-5 w-full max-md:h-7"
        />
      ) : (
        <p className="pt-2 text-[12.5px] text-mute">Watch the video too. Then the time bar shows here.</p>
      )}
      <div className="flex items-center gap-0.5 pb-1.5">
        <button type="button" onClick={() => go(room.playing ? "pause" : "play")} aria-label={room.playing ? "Pause for everyone" : "Play for everyone"} className="press tap mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-co text-white hover:brightness-110 max-md:h-11 max-md:w-11">
          <Icon name={room.playing ? "pause" : "play"} size={17} />
        </button>
        <button type="button" onClick={() => go("seek", Math.max(0, place - 10))} aria-label="Back 10 seconds" title="Back 10 seconds" className={tool}>
          −10
        </button>
        <button type="button" onClick={() => go("seek", place + 10)} aria-label="Forward 10 seconds" title="Forward 10 seconds" className={tool}>
          +10
        </button>
        <span className="ml-1.5 flex min-w-0 flex-col leading-tight">
          <span className="whitespace-nowrap text-[13px] font-semibold tabular-nums">
            {clock(at)}
            {length ? <span className="font-normal text-mute"> / {clock(length)}</span> : null}
          </span>
          <span className="truncate text-[11.5px] text-mute">for everyone</span>
        </span>
        <span className="ml-auto flex items-center gap-0.5">
          <label className="relative flex items-center">
            <span className="sr-only">Speed</span>
            <select value={room.rate} onChange={(e) => go("rate", Number(e.target.value))} title="Speed" className="tap h-9 cursor-pointer appearance-none rounded-lg bg-paper pl-1 pr-[22px] text-[13px] [text-align-last:right] font-semibold text-mute outline-none hover:bg-soft hover:text-ink focus-visible:ring-2 focus-visible:ring-co max-md:h-11">
              {RATES.map((r) => (
                <option key={r} value={r} className="bg-paper text-ink">
                  {r}×
                </option>
              ))}
            </select>
            <Icon name="chevron" size={12} className="pointer-events-none absolute right-1.5 rotate-90 text-mute" />
          </label>
          <button type="button" onClick={() => void run("watch_skip", { p_item: item.id })} aria-label="Next video for everyone" title="Next video" className={tool}>
            <Icon name="next" size={18} />
          </button>
          <button type="button" onClick={onStop} aria-label="Stop for everyone" title="Stop for everyone" className={`${tool} hover:!bg-badbg hover:!text-bad`}>
            <Icon name="stop" size={18} />
          </button>
        </span>
      </div>
    </div>
  );
}

/** One video in the list: play it, or take it out. */
function VideoRow({ item, me, host, thumb, onRemove, onPlay }: { item: WatchItem; me: string; host: boolean; thumb: boolean; onRemove: () => void; onPlay: () => void }) {
  const old = item.status === "played";
  return (
    <li className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-ink/[0.035]">
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://i.ytimg.com/vi/${item.yt_id}/mqdefault.jpg`} alt="" width={88} height={50} loading="lazy" className={`h-[50px] w-[88px] shrink-0 rounded-lg bg-soft object-cover ${old ? "opacity-70" : ""}`} />
      ) : (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-soft text-mute">
          <Icon name={old ? "check" : "play"} size={15} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words text-[14px] font-semibold leading-snug">{item.title}</p>
        <p className="mt-0.5 truncate text-[12.5px] text-mute">{old ? item.author : `from ${item.suggested_by === me ? "you" : item.suggested_name}`}</p>
      </div>
      <span className="flex shrink-0">
        {host && (
          <button type="button" onClick={onPlay} aria-label={`${old ? "Play again" : "Play now"}: ${item.title}`} title={old ? "Play again" : "Play now"} className={`${tool} hover:!text-co`}>
            <Icon name={old ? "refresh" : "play"} size={17} />
          </button>
        )}
        {(host || (item.suggested_by === me && item.status === "queued")) && (
          <button type="button" onClick={onRemove} aria-label={`Remove: ${item.title}`} title="Remove" className={`${tool} hover:!bg-badbg hover:!text-bad`}>
            <Icon name="trash" size={16} />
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
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={340} placeholder="brave, journey, island" className="min-h-[46px] rounded-xl border border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co" />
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
  const add = (dark = false) => (
    <div className="w-full">
      <form onSubmit={(e) => void suggest(e)} className={`flex h-11 items-center gap-2 rounded-xl bg-paper pl-3 pr-1 text-ink focus-within:shadow-[inset_0_0_0_2px_rgb(var(--co))] ${dark ? "" : edge}`}>
        <Icon name="link" size={16} className="shrink-0 text-mute" />
        <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" maxLength={400} placeholder="Paste a YouTube link" aria-label="YouTube link" className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute md:text-[14.5px]" />
        <button type="submit" disabled={!link.trim() || adding} className="press tap h-9 shrink-0 rounded-lg bg-co px-3.5 text-[14px] font-semibold text-white disabled:!bg-transparent disabled:!text-mute">
          {adding ? "Checking…" : "Add"}
        </button>
      </form>
      {note && (
        <p role="status" className={`mt-2 rounded-lg px-3 py-1.5 text-left text-[13.5px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
          {note.text}
        </p>
      )}
    </div>
  );
  const legal = "underline underline-offset-2 hover:opacity-80";
  const start = "press tap inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-6 text-[15.5px] font-semibold text-[#12141c] hover:bg-white/90";
  const section = "flex items-center gap-2 text-[14px] font-bold";
  const bad = status === "paused-here" || status === "away" || status === "blocked";

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className={`flex min-w-0 flex-col lg:min-h-0 lg:flex-1 ${tab === "list" ? "min-h-0 flex-1" : "shrink-0 lg:shrink"}`}>
        {/* The screen. Nothing is ever drawn over YouTube's player. */}
        {live ? (
          <div className="flex shrink-0 justify-center bg-[#0b0c12]">
            <div className="aspect-video min-h-[200px] w-full lg:max-h-[58dvh] lg:w-auto lg:min-w-[60%] lg:max-w-full lg:flex-1">
              <WatchPlayer item={current} room={room} serverNow={w.serverNow} onStatus={setStatus} onLength={onLength} onEnded={onEnded} rejoin={rejoin} place={place} onAlone={alone ? onAlone : null} />
            </div>
          </div>
        ) : (
          <div className={`flex w-full shrink-0 flex-col items-center justify-center gap-3 bg-[#0b0c12] bg-[radial-gradient(90%_120%_at_50%_0%,#27325e_0%,#141829_45%,#0b0c12_100%)] px-5 py-6 text-center text-white ${tabs ? "aspect-video lg:max-h-[58dvh]" : "min-h-[260px] md:min-h-[320px] lg:flex-1"}`}>
            {!room ? (
              <p className="text-[14px] text-white/75">Loading…</p>
            ) : current ? (
              <>
                <p className="text-[13px] text-white/75">{room.playing ? "Playing now" : "Ready to start"}</p>
                <h2 className="headword -mt-2 line-clamp-2 max-w-[560px] !text-white break-words text-[21px] leading-tight md:text-[27px]">{current.title}</h2>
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
                  className={`${start} mt-1`}
                >
                  <Icon name="play" size={17} />
                  Watch together
                </button>
                <p className="mt-1 max-w-[420px] text-[12px] leading-snug text-white/70">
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
                <h2 className="headword !text-white text-[23px] leading-tight md:text-[30px]">What do you want to watch?</h2>
                <p className="-mt-1.5 text-[14px] text-white/75">Add a video. It plays at the same moment for everyone in the room.</p>
                <div className="mt-1.5 w-full max-w-[440px]">{add(true)}</div>
              </>
            ) : (
              <>
                <p className="text-[13px] text-white/75">Up next</p>
                <h2 className="headword -mt-2 line-clamp-2 max-w-[560px] !text-white break-words text-[21px] leading-tight md:text-[27px]">{next[0].title}</h2>
                {host ? (
                  <button type="button" onClick={() => void begin(next[0].id)} className={`${start} mt-1`}>
                    <Icon name="play" size={17} />
                    Start
                  </button>
                ) : (
                  <p className="text-[14px] text-white/75">The room admin starts it.</p>
                )}
              </>
            )}
          </div>
        )}

        {host && current && room && <HostBar item={current} w={w} run={run} onStop={() => setStopping(true)} onMove={() => setRejoin((n) => n + 1)} />}

        {live && (
          // One row of one height, whatever it says: nothing below may move under a finger.
          <div className="flex h-11 shrink-0 items-center gap-1.5 px-2 md:px-3">
            {!bad && (
              <span className="flex shrink-0" role="group" aria-label="Quick reactions">
                {EMOJIS.slice(0, 5).map((e) => (
                  <button key={e} type="button" onClick={() => w.cheer(e)} aria-label={`Send ${e}`} className="press tap grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[18px] hover:bg-ink/[0.06] md:h-9 md:w-9">
                    {e}
                  </button>
                ))}
              </span>
            )}
            <p role="status" className={status === "together" ? "sr-only" : `min-w-0 truncate px-1.5 text-[13px] font-semibold ${bad ? "" : "ml-auto"} ${STATUS[status].look}`}>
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
                    className={chip}
                  >
                    Bring all here
                  </button>
                )}
                <button type="button" onClick={() => setRejoin((n) => n + 1)} className="press tap h-8 shrink-0 rounded-lg bg-co px-3 text-[13px] font-semibold text-white max-md:h-10">
                  Join the others
                </button>
              </span>
            )}
            {status === "blocked" && (
              <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className={`${chip} ml-auto`}>
                <Icon name="external" size={14} />
                Open it on YouTube
              </a>
            )}
            {/* A reaction takes the place of the faces for a moment. */}
            {status === "together" && (
              <span className="ml-auto flex min-w-0 justify-end overflow-hidden px-1.5 text-mute">
                {w.cheers.length ? (
                  w.cheers.slice(-1).map((c) => (
                    <span key={c.id} className="pop-in inline-flex h-8 min-w-0 items-center gap-1 rounded-full bg-hl px-2.5 text-[13px] font-semibold text-[#15171e] motion-reduce:animate-none">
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
        )}

        {tabs && (
          <div role="tablist" aria-label="Watch room" className="flex shrink-0 gap-5 px-4 shadow-[0_1px_0_rgb(var(--ink)/0.08)] lg:hidden">
            {(["chat", "list"] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`tap -mb-px min-h-[42px] border-b-2 text-[14px] font-semibold ${tab === t ? "border-co text-ink" : "border-transparent text-mute"}`}>
                {t === "chat" ? "Chat" : "Videos"}
                {t === "list" && next.length > 0 && <span className="ml-1.5 rounded-full bg-ink/[0.07] px-1.5 py-0.5 text-[12px] tabular-nums">{next.length}</span>}
              </button>
            ))}
          </div>
        )}

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 md:px-5 ${live ? "lg:pt-1" : ""} ${tabs ? "lg:block" : ""} ${tab === "list" ? "" : "hidden"}`}>
          {live && (
            <div className="flex flex-col gap-2 pb-1">
              <div>
                <h2 className="headword break-words text-[18px] leading-snug md:text-[19px]">{current.title}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <p className="min-w-0 truncate text-[13px] text-mute">
                    {current.author ? `${current.author} · ` : ""}from {current.suggested_by === me ? "you" : current.suggested_name}
                  </p>
                  <div className="flex gap-1.5 sm:ml-auto">
                    {host && (
                      <button type="button" onClick={() => setWordsFor(current)} title="Words to listen for" className={chip}>
                        <Icon name="cards" size={14} />
                        {current.words.length ? "Change words" : "Add words"}
                      </button>
                    )}
                    <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" title="Open it on YouTube" className={chip}>
                      <Icon name="external" size={14} />
                      YouTube
                    </a>
                    <button type="button" onClick={() => setWatching(false)} title="Close the video on this screen only" className={chip}>
                      <Icon name="eyeOff" size={14} />
                      Stop<span className="-ml-1 max-sm:sr-only"> watching</span>
                    </button>
                  </div>
                </div>
              </div>
              {current.words.length > 0 && (
                <div className="flex w-full flex-wrap items-center gap-1.5">
                  <span className="mr-0.5 text-[13px] text-mute">Listen for</span>
                  {current.words.map((x) => (
                    <button key={x} type="button" onClick={() => setWord(x)} className="tap h-7 rounded-full bg-hl/60 px-2.5 text-[13.5px] font-semibold hover:bg-hl max-md:h-9 max-md:px-3">
                      {x}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!idle && (
            <section className={live ? "mt-3.5 border-t border-line pt-3.5" : ""}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <h3 className={section}>
                  Up next
                  {next.length > 0 && <span className="text-[13px] font-normal tabular-nums text-mute">{next.length}</span>}
                </h3>
                <div className="w-full sm:ml-auto sm:w-[320px]">{add()}</div>
              </div>
              {next.length > 0 ? <div className="mt-2">{rows(next)}</div> : <p className="mt-2 text-[13.5px] text-mute">Nothing waits. Add a video and it plays after this one.</p>}
            </section>
          )}
          {played.length > 0 && (
            <section className="mt-4">
              <h3 className={`${section} mb-1`}>Watched before</h3>
              {rows(played.slice(0, 5))}
            </section>
          )}
          <p className="mt-5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-mute">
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

      <div className={`relative min-h-0 flex-1 flex-col lg:flex lg:w-[340px] lg:flex-none lg:shadow-[-1px_0_0_rgb(var(--ink)/0.08)] xl:w-[360px] ${tab === "chat" ? "flex" : "hidden"}`}>{children}</div>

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
