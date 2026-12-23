"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EMOJIS } from "@/lib/chat";
import { createClient } from "@/lib/supabase/client";
import { leaveLofi } from "@/lib/voice/lofi";
import { RATES, byVotes, clock, placeNow, untilText, watchError, type WatchItem } from "@/lib/watch";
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
  catching: { text: "Catching up… if an ad plays, this waits for it", look: "text-mute" },
  "paused-here": { text: "You paused. The others are still watching", look: "text-ink" },
  paused: { text: "Paused for everyone", look: "text-mute" },
  tap: { text: "Press play in the video to start", look: "text-ink" },
  blocked: { text: "This video can’t play here", look: "text-bad" },
  offline: { text: "YouTube can’t be reached", look: "text-bad" },
};

/** Play, pause, jump and speed, for everyone in the room. */
function HostBar({ item, w, run, onStop }: { item: WatchItem; w: Watch; run: (fn: string, args: Record<string, unknown>) => Promise<boolean>; onStop: () => void }) {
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
  const go = (action: string, value: number | null = null) => run("watch_control", { p_item: item.id, p_action: action, p_value: value });
  const drop = async () => {
    if (drag === null) return;
    await go("seek", drag);
    setDrag(null);
  };
  const round = "tap grid h-11 min-w-[44px] shrink-0 place-items-center rounded-xl px-2 text-[14px] font-semibold tabular-nums hover:bg-line";
  return (
    <div className="rounded-2xl bg-soft px-2.5 py-2" role="group" aria-label="Controls for everyone">
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" onClick={() => void go(room.playing ? "pause" : "play")} aria-label={room.playing ? "Pause for everyone" : "Play for everyone"} className="press tap grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-co text-white">
          <Icon name={room.playing ? "pause" : "play"} size={20} />
        </button>
        <button type="button" onClick={() => void go("seek", Math.max(0, place - 10))} aria-label="Back 10 seconds" className={round}>
          −10
        </button>
        <button type="button" onClick={() => void go("seek", place + 10)} aria-label="Forward 10 seconds" className={round}>
          +10
        </button>
        <label className="ml-1 flex items-center gap-1.5 text-[13.5px] text-mute">
          Speed
          <select value={room.rate} onChange={(e) => void go("rate", Number(e.target.value))} className="h-11 rounded-xl bg-paper px-2 text-[14.5px] font-semibold text-ink outline-none focus:ring-2 focus:ring-co">
            {RATES.map((r) => (
              <option key={r} value={r}>
                {r === 1 ? "Normal" : `${r}×`}
              </option>
            ))}
          </select>
        </label>
        <span className="ml-auto flex gap-1">
          <button type="button" onClick={() => void run("watch_skip", { p_item: item.id })} className={`${round} text-co`}>
            Next video
          </button>
          <button type="button" onClick={onStop} className={`${round} text-bad`}>
            Stop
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
            onPointerUp={() => void drop()}
            onKeyUp={() => void drop()}
            onBlur={() => void drop()}
            aria-label="Place in the video, for everyone"
            aria-valuetext={clock(drag ?? place)}
            className="h-8 min-w-0 flex-1 accent-[rgb(var(--co))]"
          />
          <span>{clock(length)}</span>
        </div>
      ) : (
        <p className="px-1 pt-1 text-[13px] text-mute">Watch the video yourself too: MIMO then learns how long it is and can start the next one.</p>
      )}
    </div>
  );
}

function VideoRow({ item, votes, me, host, thumb, party, onVote, onRemove, onApprove, onPlay, onWords }: { item: WatchItem; votes: string[]; me: string; host: boolean; thumb: boolean; party: boolean; onVote: () => void; onRemove: () => void; onApprove: () => void; onPlay: () => void; onWords: () => void }) {
  const mine = votes.includes(me);
  const act = "tap min-h-[38px] rounded-lg px-2 text-[13.5px] font-semibold hover:bg-soft";
  return (
    <li className="flex items-start gap-3 border-b border-line py-3 last:border-0">
      {item.status !== "played" && !party && (
        <button
          type="button"
          onClick={onVote}
          aria-pressed={mine}
          aria-label={`Vote for ${item.title}. ${votes.length} votes`}
          className={`tap flex h-[52px] w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl text-[15px] font-bold tabular-nums ring-inset ${mine ? "bg-co text-white" : "text-ink ring-1 ring-line hover:ring-co"}`}
        >
          <Icon name="arrow" size={15} className="-rotate-90" />
          {votes.length}
        </button>
      )}
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://i.ytimg.com/vi/${item.yt_id}/mqdefault.jpg`} alt="" width={92} height={52} loading="lazy" className="h-[52px] w-[92px] shrink-0 rounded-lg bg-soft object-cover" />
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words text-[15.5px] font-semibold leading-snug">{item.title}</p>
        <p className="mt-0.5 truncate text-[13px] text-mute">
          {item.author}
          {item.status !== "played" && ` · from ${item.suggested_by === me ? "you" : item.suggested_name}`}
        </p>
        {item.words.length > 0 && item.status !== "played" && <p className="mt-0.5 truncate text-[13px] text-co">Listen for: {item.words.join(", ")}</p>}
        <div className="-ml-2 mt-0.5 flex flex-wrap">
          {host && (
            <button type="button" onClick={onPlay} className={`${act} text-co`}>
              {item.status === "played" ? "Play again" : "Play now"}
            </button>
          )}
          {host && !party && item.status !== "played" && (
            <button type="button" onClick={onApprove} className={`${act} ${item.status === "suggested" ? "text-co" : "text-mute"}`}>
              {item.status === "suggested" ? "Approve" : "Take back"}
            </button>
          )}
          {host && item.status !== "played" && (
            <button type="button" onClick={onWords} className={`${act} text-mute`}>
              Words
            </button>
          )}
          <a href={`https://www.youtube.com/watch?v=${item.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className={`${act} inline-flex items-center text-mute`}>
            On YouTube
          </a>
          {(host || (item.suggested_by === me && item.status === (party ? "queued" : "suggested"))) && (
            <button type="button" onClick={onRemove} className={`${act} text-bad`}>
              Remove
            </button>
          )}
        </div>
      </div>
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

function TimeModal({ onSave, onClose }: { onSave: (at: string, note: string) => Promise<string | null>; onClose: () => void }) {
  const [at, setAt] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const field = "min-h-[46px] rounded-xl border-2 border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co";
  return (
    <Modal onClose={onClose} labelledBy="watch-time" width={440}>
      <ModalHead id="watch-time" title="Next watch time" onClose={onClose} note="Everyone sees it in their own time zone." />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (at) setErr(await onSave(new Date(at).toISOString(), note));
        }}
        className="flex flex-col gap-3"
      >
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-semibold">Day and time</span>
          <input type="datetime-local" required value={at} onChange={(e) => setAt(e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-semibold">Note (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Short cartoons, level A2" className={field} />
        </label>
        {err && (
          <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
            {err}
          </p>
        )}
        <button type="submit" className="press tap min-h-[46px] self-end rounded-xl bg-co px-5 font-semibold text-white">
          Set the time
        </button>
      </form>
    </Modal>
  );
}

/**
 * The watch room: the video, what comes next, and the chat beside it.
 * The chat is passed in as `children`. `party` is the id of a private room: no votes and no approval there.
 */
export function WatchRoomView({ w, me, host, accounts, watching, setWatching, party = null, children }: { w: Watch; me: string; host: boolean; accounts: Account[]; watching: boolean; setWatching: (v: boolean) => void; party?: string | null; children: React.ReactNode }) {
  const [tab, setTab] = useState<"chat" | "list">("chat");
  const [status, setStatus] = useState<PlayerStatus>("loading");
  const [rejoin, setRejoin] = useState(0);
  const [link, setLink] = useState("");
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [wordsFor, setWordsFor] = useState<WatchItem | null>(null);
  const [timing, setTiming] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [removing, setRemoving] = useState<WatchItem | null>(null);
  const { room, current, votes, reload } = w;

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
  const onLength = useCallback((item: number, seconds: number) => void (host && call("watch_length", { p_item: item, p_seconds: seconds })), [host, call]);
  const onEnded = useCallback((item: number) => void call("watch_ended", { p_item: item }), [call]);

  async function suggest(e: React.FormEvent) {
    e.preventDefault();
    if (!link.trim() || adding) return;
    setAdding(true);
    try {
      const r = await fetch("/api/watch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(party ? { url: link, room: party } : { url: link }) });
      const j = (await r.json()) as { ok?: boolean; error?: string; title?: string };
      if (j.ok) {
        setLink("");
        setNote({ text: host || party ? `Added: ${j.title}` : `Thanks! A moderator will look at “${j.title}”.`, bad: false });
        reload();
      } else setNote({ text: watchError(j.error), bad: true });
    } catch {
      setNote({ text: watchError(""), bad: true });
    }
    setAdding(false);
  }

  const people = w.watchers.map((id) => accounts.find((a) => a.id === id)).filter((a): a is Account => Boolean(a));
  const nameOf = (id: string) => (id === me ? "You" : (accounts.find((a) => a.id === id)?.name ?? "Someone"));
  const next = byVotes(w.items.filter((i) => i.status === "queued"), votes);
  const waiting = byVotes(w.items.filter((i) => i.status === "suggested"), votes);
  const played = w.items.filter((i) => i.status === "played" && i.id !== current?.id);
  const live = watching && current && room;

  const rows = (list: WatchItem[]) => (
    <ul>
      {list.map((i) => (
        <VideoRow
          key={i.id}
          item={i}
          votes={votes.get(i.id) ?? []}
          me={me}
          host={host}
          thumb={watching}
          party={Boolean(party)}
          onVote={() => void run("watch_vote", { p_id: i.id })}
          onRemove={() => setRemoving(i)}
          onApprove={() => void run("watch_approve", { p_id: i.id, p_on: i.status === "suggested" })}
          onPlay={() => void run("watch_play", { p_id: i.id })}
          onWords={() => setWordsFor(i)}
        />
      ))}
    </ul>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className={`flex min-w-0 flex-col lg:min-h-0 lg:flex-1 ${tab === "list" ? "min-h-0 flex-1" : "shrink-0 lg:shrink"}`}>
        {/* The screen. Nothing is ever drawn over YouTube's player. */}
        {live ? (
          <div className="flex shrink-0 justify-center bg-ink">
            <div className="aspect-video min-h-[200px] w-full lg:max-h-[54dvh] lg:w-auto lg:min-w-[60%] lg:max-w-full lg:flex-1">
              <WatchPlayer item={current} room={room} serverNow={w.serverNow} onStatus={setStatus} onLength={onLength} onEnded={onEnded} rejoin={rejoin} />
            </div>
          </div>
        ) : (
          <div className="flex shrink-0 flex-col items-center gap-2 bg-[linear-gradient(rgb(var(--soft)),rgb(var(--paper)))] px-5 py-4 text-center md:py-8">
            <ScreenArt className="w-[104px] md:w-[170px]" />
            {!room ? (
              <p className="text-[15px] text-mute">Loading…</p>
            ) : current ? (
              <>
                <p className="font-hand text-[18px] leading-none text-co">{room.playing ? "playing now" : "paused"}</p>
                <h2 className="headword line-clamp-2 max-w-[560px] break-words text-[22px] leading-tight md:text-[28px]">{current.title}</h2>
                <Watchers list={people} />
                <button
                  type="button"
                  onClick={() => {
                    leaveLofi();
                    setStatus("loading");
                    setWatching(true);
                  }}
                  className="btn btn-primary press mt-1 min-h-[50px] px-6 text-[16.5px]"
                >
                  <Icon name="play" size={18} />
                  Watch together
                </button>
                <p className="max-w-[440px] text-[12.5px] leading-snug text-mute">
                  YouTube plays the video. By pressing this you agree to the{" "}
                  <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
                    YouTube Terms
                  </a>{" "}
                  and share data with Google (
                  <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
                    Privacy Policy
                  </a>
                  ).{" "}
                  <Link href="/watch-privacy" className="underline underline-offset-2 hover:text-ink">
                    More
                  </Link>
                </p>
              </>
            ) : (
              <>
                <h2 className="headword text-[22px] leading-tight md:text-[28px]">Nothing is playing right now</h2>
                {room.next_at && Date.parse(room.next_at) > w.serverNow() - 30 * 60_000 ? (
                  <p className="max-w-[460px] text-[15.5px] leading-relaxed">
                    We watch together{" "}
                    <strong className="bg-[linear-gradient(transparent_60%,rgb(var(--hl))_60%,rgb(var(--hl))_92%,transparent_92%)]">
                      {new Date(room.next_at).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                    </strong>{" "}
                    <span className="text-mute">({untilText(room.next_at, w.serverNow())})</span>
                    {room.next_note && <span className="block text-[14.5px] text-mute">{room.next_note}</span>}
                  </p>
                ) : (
                  <p className="max-w-[420px] text-[15px] text-mute">
                    {!party ? "Add a YouTube link and vote. When a moderator starts a video, everyone sees the same moment." : host ? "Add a YouTube link and start it. Everyone in the room sees the same moment." : "Add a YouTube link. When the room admin starts it, everyone sees the same moment."}
                  </p>
                )}
                {host && (
                  <div className="mt-1 flex flex-wrap justify-center gap-2">
                    {next[0] && (
                      <button type="button" onClick={() => void run("watch_play", { p_id: next[0].id })} className="press tap inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-co px-4 font-semibold text-white">
                        <Icon name="play" size={17} />
                        Start the first video
                      </button>
                    )}
                    {!party && (
                      <button type="button" onClick={() => (room.next_at ? void run("watch_schedule", { p_at: null }) : setTiming(true))} className="tap min-h-[44px] rounded-xl bg-soft px-4 font-semibold hover:bg-line">
                        {room.next_at ? "Remove the time" : "Set a time"}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {live && (
          <div className="shrink-0 px-3 pt-2.5 md:px-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p role="status" className={`flex min-h-[32px] items-center gap-1.5 text-[13.5px] font-semibold ${STATUS[status].look}`}>
                <span className={`h-2 w-2 shrink-0 rounded-full ${status === "together" ? "bg-ok" : status === "blocked" || status === "offline" ? "bg-bad" : "bg-line"}`} aria-hidden="true" />
                {STATUS[status].text}
              </p>
              {status === "paused-here" && (
                <button type="button" onClick={() => setRejoin((n) => n + 1)} className="press tap min-h-[36px] rounded-lg bg-co px-3 text-[13.5px] font-semibold text-white">
                  Join the others
                </button>
              )}
              {status === "blocked" && (
                <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className="text-[13.5px] font-semibold text-co underline underline-offset-2">
                  Open it on YouTube
                </a>
              )}
              <span className="ml-auto">
                <Watchers list={people} />
              </span>
            </div>
            <div className="flex items-center gap-0.5 overflow-hidden" role="group" aria-label="Quick reactions">
              {EMOJIS.slice(0, 6).map((e) => (
                <button key={e} type="button" onClick={() => w.cheer(e)} aria-label={`Send ${e}`} className="press tap grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[21px] hover:bg-soft">
                  {e}
                </button>
              ))}
              <span className="flex min-w-0 flex-1 justify-end gap-1.5 overflow-hidden" aria-live="off">
                {w.cheers.slice(-4).map((c) => (
                  <span key={c.id} className="pop-in inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-hl px-2.5 text-[13px] font-semibold text-ink motion-reduce:animate-none">
                    <span className="text-[17px] leading-none">{c.emoji}</span>
                    {nameOf(c.user)}
                  </span>
                ))}
              </span>
            </div>
          </div>
        )}

        <div role="tablist" aria-label="Watch room" className="mx-3 mb-1 mt-2 grid shrink-0 grid-cols-2 gap-1 rounded-2xl bg-ink/[0.05] p-1 lg:hidden">
          {(["chat", "list"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`tap min-h-[40px] rounded-xl text-[14.5px] font-semibold ${tab === t ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute"}`}>
              {t === "chat" ? "Chat" : `Videos${next.length + waiting.length ? ` (${next.length + waiting.length})` : ""}`}
            </button>
          ))}
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 md:px-5 lg:block ${tab === "list" ? "" : "hidden"}`}>
          {live && (
            <div className="mb-4">
              <h2 className="headword break-words text-[20px] leading-tight md:text-[23px]">{current.title}</h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[14px] text-mute">
                {current.author}
                <a href={`https://www.youtube.com/watch?v=${current.yt_id}`} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-co hover:underline">
                  On YouTube
                </a>
                <button type="button" onClick={() => setWatching(false)} className="tap font-semibold text-co hover:underline">
                  Stop watching
                </button>
              </p>
              {current.words.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="font-hand text-[18px] leading-none text-co">listen for:</span>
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
              <HostBar item={current} w={w} run={run} onStop={() => setStopping(true)} />
            </div>
          )}

          <form onSubmit={(e) => void suggest(e)} className="flex items-center gap-1.5 rounded-xl bg-soft p-1.5 ring-co/40 focus-within:ring-2">
            <Icon name="link" size={18} className="ml-1.5 shrink-0 text-mute" />
            <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" maxLength={400} placeholder="Paste a YouTube link" aria-label="YouTube link" className="min-h-[42px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute" />
            <button type="submit" disabled={!link.trim() || adding} className="press tap min-h-[42px] shrink-0 rounded-xl bg-co px-4 text-[15px] font-semibold text-white disabled:opacity-40">
              {adding ? "Checking…" : host || party ? "Add" : "Suggest"}
            </button>
          </form>
          {note && (
            <p role="status" className={`mt-2 rounded-xl px-3 py-2 text-[14px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
              {note.text}
            </p>
          )}

          {next.length > 0 && (
            <section className="mt-4">
              <h3 className="text-[16px] font-bold">Up next</h3>
              {rows(next)}
            </section>
          )}
          {waiting.length > 0 && (
            <section className="mt-4">
              <h3 className="text-[16px] font-bold">Suggestions</h3>
              <p className="text-[13.5px] text-mute">{host ? "Look at a video before you approve it." : "A moderator looks at these first. Your vote helps."}</p>
              {rows(waiting)}
            </section>
          )}
          {next.length + waiting.length === 0 && <p className="mt-4 font-hand text-[20px] text-mute">the list is empty. what do you want to watch?</p>}
          {played.length > 0 && (
            <section className="mt-4">
              <h3 className="text-[16px] font-bold">Watched before</h3>
              {rows(played.slice(0, 5))}
            </section>
          )}
          <p className="mt-5 border-t border-line pt-3 text-[13px] leading-relaxed text-mute">
            Videos are played by YouTube. When you press “Watch together” you agree to the{" "}
            <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
              YouTube Terms of Service
            </a>
            , and YouTube gets data like your IP address (
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
              Google Privacy Policy
            </a>
            ). Before that, nothing goes to YouTube from your device.{" "}
            <Link href="/watch-privacy" className="underline underline-offset-2 hover:text-ink">
              What MIMO keeps
            </Link>
          </p>
        </div>
      </div>

      <div className={`relative min-h-0 flex-1 flex-col lg:flex lg:w-[370px] lg:flex-none lg:shadow-[-1px_0_0_rgb(var(--ink)/0.07)] ${tab === "chat" ? "flex" : "hidden"}`}>{children}</div>

      {word && <WordSheet key={word} word={word} onClose={() => setWord(null)} />}
      {timing && (
        <TimeModal
          onClose={() => setTiming(false)}
          onSave={async (at, text) => {
            const problem = await call("watch_schedule", { p_at: at, p_note: text });
            if (!problem) setTiming(false);
            return problem;
          }}
        />
      )}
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
