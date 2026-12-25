"use client";

import { useEffect, useRef, useState } from "react";
import { FAR, NEAR, correction, placeNow, type WatchItem, type WatchRoom } from "@/lib/watch";

/** The few parts of YouTube's IFrame Player API used here. */
type YTPlayer = {
  loadVideoById: (o: { videoId: string; startSeconds: number }) => void;
  cueVideoById: (o: { videoId: string; startSeconds: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (s: number, ahead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  getPlaybackRate: () => number;
  setPlaybackRate: (r: number) => void;
  destroy: () => void;
};
type YTApi = { Player: new (el: HTMLElement, o: Record<string, unknown>) => YTPlayer };
type WithYT = Window & { YT?: Partial<YTApi>; onYouTubeIframeAPIReady?: () => void };

const apis = new WeakMap<Window, Promise<YTApi>>();
/** YouTube's script is only loaded once someone has pressed Watch. The player talks to the window it is in, so the small window loads its own. */
function loadApi(w: WithYT): Promise<YTApi> {
  const known = apis.get(w);
  if (known) return known;
  const api = new Promise<YTApi>((resolve, reject) => {
    if (w.YT?.Player) return resolve(w.YT as YTApi);
    const before = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      before?.();
      resolve(w.YT as YTApi);
    };
    const s = w.document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    const fail = () => {
      apis.delete(w);
      s.remove();
      reject(new Error("no youtube"));
    };
    s.onerror = fail;
    window.setTimeout(() => !w.YT?.Player && fail(), 15_000);
    w.document.head.appendChild(s);
  });
  apis.set(w, api);
  return api;
}

export type PlayerStatus = "loading" | "together" | "catching" | "paused-here" | "away" | "paused" | "tap" | "blocked" | "offline";

const PLAYING = 1;
const PAUSED = 2;
const ENDED = 0;

/**
 * YouTube's player, kept at the room's place. YouTube's own buttons stay visible and work for
 * this member only: who moves YouTube's time bar stays there until they join the others again. It never plays while the page can't be seen: YouTube doesn't allow that.
 */
export function WatchPlayer({
  item,
  room,
  serverNow,
  onStatus,
  onLength,
  onEnded,
  rejoin,
  place,
  onAlone,
}: {
  item: WatchItem;
  room: WatchRoom;
  serverNow: () => number;
  onStatus: (s: PlayerStatus) => void;
  onLength: (item: number, seconds: number) => void;
  onEnded: (item: number) => void;
  /** Goes up when the member asks to catch up with the others. */
  rejoin: number;
  /** Filled in here: where this member's own video is. */
  place: React.MutableRefObject<() => number>;
  /** Set when a host watches alone: then the room follows this player, and this player never has to jump. */
  onAlone: ((seconds: number) => void) | null;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const now = useRef({ item, room, serverNow, onStatus, onLength, onEnded, onAlone });
  now.current = { item, room, serverNow, onStatus, onLength, onEnded, onAlone };
  /** Paused by this member with YouTube's own button. */
  const own = useRef(false);
  /** This member moved YouTube's own time bar. */
  const away = useRef(false);
  /** Was in time since the last jump. Before that, a leap is only an ad that ended or a late start. */
  const settled = useRef(false);
  /** When MIMO last told the player something, so its answer isn't read as the member's. */
  const told = useRef(0);
  const seeked = useRef(0);
  /** The place at the last look, or -1 just after a jump. */
  const before = useRef(-1);
  const beforeAt = useRef(0);
  /** Jumping costs loading time. Each jump teaches how far ahead to aim, so a slow phone lands in time. */
  const lead = useRef(0.4);
  const landing = useRef(false);
  /** Jumps in a row that didn't help, and quiet seconds since. */
  const tries = useRef(0);
  /** Closing a gap by speed, since when. */
  const easing = useRef(0);
  const followed = useRef(0);
  const last = useRef<WatchRoom | null>(null);
  const calm = useRef(0);
  const blocked = useRef(false);
  const loadedAt = useRef(0);
  const sentLength = useRef<number | null>(null);
  const sentEnd = useRef<number | null>(null);
  const status = useRef<PlayerStatus | null>(null);
  /** YouTube's rules: nothing plays in a page that nobody can see. The small window is always seen, also when the page behind it isn't. */
  const asleep = () => holder.current?.ownerDocument.hidden ?? true;
  const say = (s: PlayerStatus) => {
    if (status.current === s) return;
    status.current = s;
    now.current.onStatus(s);
  };

  const jump = (p: YTPlayer, to: number, playing: boolean) => {
    told.current = seeked.current = Date.now();
    before.current = -1;
    settled.current = false;
    easing.current = 0;
    landing.current = playing;
    const length = p.getDuration() || Infinity;
    p.seekTo(Math.min(playing ? to + lead.current : to, length), true);
  };

  place.current = () => player.current?.getCurrentTime() ?? 0;

  useEffect(() => {
    let stop = false;
    const view = holder.current!.ownerDocument.defaultView!;
    const el = view.document.createElement("div");
    holder.current!.appendChild(el);
    say("loading");
    void loadApi(view)
      .then((YT) => {
        if (stop) return;
        const { item: i, room: r, serverNow: n } = now.current;
        loadedAt.current = Date.now();
        player.current = new YT.Player(el, {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          videoId: i.yt_id,
          playerVars: { autoplay: r.playing && !asleep() ? 1 : 0, start: Math.floor(placeNow(r, n())), playsinline: 1, rel: 0, origin: window.location.origin },
          events: {
            onReady: () => {
              if (stop) return;
              told.current = Date.now();
              setReady(true);
            },
            onStateChange: ({ data }: { data: number }) => {
              if (data === PLAYING) {
                own.current = false;
                blocked.current = false;
              }
              if (data === PAUSED && now.current.room.playing && !asleep() && Date.now() - told.current > 1200) own.current = true;
            },
            onError: () => {
              blocked.current = true;
              say("blocked");
            },
          },
        });
      })
      .catch(() => !stop && say("offline"));
    const box = holder.current;
    return () => {
      stop = true;
      try {
        player.current?.destroy();
      } catch {}
      player.current = null;
      box?.replaceChildren();
    };
    // One player for as long as the member watches; the next video opens in the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Another video.
  const shown = useRef(item.yt_id);
  const shownItem = useRef(item.id);
  useEffect(() => {
    const p = player.current;
    if (!ready || !p) return;
    if (shownItem.current === item.id && shown.current === item.yt_id) return;
    shown.current = item.yt_id;
    shownItem.current = item.id;
    own.current = away.current = settled.current = landing.current = false;
    before.current = -1;
    blocked.current = false;
    told.current = seeked.current = loadedAt.current = Date.now();
    const { room: r, serverNow: n } = now.current;
    const at = { videoId: item.yt_id, startSeconds: placeNow(r, n()) };
    // Out of sight the next video only waits; it starts when the member is back.
    if (r.playing && !asleep()) p.loadVideoById(at);
    else p.cueVideoById(at);
    say("loading");
  }, [item.id, item.yt_id, ready]);

  // The host paused, played, jumped or changed the speed: follow at once. The room is read again for many
  // other reasons too (a new video in the list, a new name); those must never touch the picture.
  const move = `${room.item_id}|${room.playing}|${room.position}|${room.rate}|${room.at}`;
  useEffect(() => {
    const p = player.current;
    const was = last.current;
    last.current = room;
    if (!ready || !p || shownItem.current !== now.current.item.id || asleep() || blocked.current) return;
    if ((own.current || away.current) && room.playing) return;
    told.current = Date.now();
    tries.current = 0;
    const target = placeNow(room, now.current.serverNow());
    const gap = Math.abs(p.getCurrentTime() - target);
    // The room itself didn't leap (it only opened, or started again): a middle gap is closed by speed.
    const leapt = was !== null && was.item_id === room.item_id && Math.abs(placeNow(was, now.current.serverNow()) - target) > NEAR;
    if (gap > (room.playing && !leapt ? FAR : NEAR)) jump(p, target, room.playing);
    if (room.playing) p.playVideo();
    else {
      own.current = away.current = false;
      p.pauseVideo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [move, ready]);

  useEffect(() => {
    if (!rejoin) return;
    own.current = away.current = false;
    const p = player.current;
    if (!p) return;
    told.current = Date.now();
    const { room: r, serverNow: n } = now.current;
    if (Math.abs(p.getCurrentTime() - placeNow(r, n())) > NEAR) jump(p, placeNow(r, n()), r.playing);
    if (r.playing) p.playVideo();
    else p.pauseVideo();
  }, [rejoin]);

  // Once a second: stay at the room's place.
  useEffect(() => {
    if (!ready) return;
    const step = () => {
      const p = player.current;
      const { item: i, room: r, serverNow: n } = now.current;
      if (!p || asleep() || shownItem.current !== i.id) return;
      const state = p.getPlayerState();
      const current = p.getCurrentTime() || 0;
      const length = p.getDuration() || 0;
      const moving = state === PLAYING && before.current >= 0 && current > before.current;
      // Further than the clock went, and MIMO didn't do it: the member moved YouTube's bar. (An ad has another length.)
      const went = current - before.current - ((Date.now() - beforeAt.current) / 1000) * r.rate;
      const same = !i.duration || Math.abs(length - i.duration) < 2;
      if (r.playing && settled.current && !now.current.onAlone && same && before.current >= 0 && Date.now() - told.current > 3000 && (went > 3 || current - before.current < -2)) away.current = true;
      before.current = current;
      beforeAt.current = Date.now();
      if (length > 1 && moving && !i.duration && sentLength.current !== i.id) {
        sentLength.current = i.id;
        now.current.onLength(i.id, length);
      }
      const target = placeNow(r, n());
      const end = i.duration ?? 0;
      const alone = now.current.onAlone;
      // Alone, the video ends when it ends here.
      const waits = alone !== null && (own.current || (current > 0 && current < end - 2));
      if (r.playing && end > 1 && target >= end && !waits && sentEnd.current !== i.id) {
        sentEnd.current = i.id;
        // Pages don't all ask in the same moment; the server takes the first.
        window.setTimeout(() => now.current.onEnded(i.id), Math.random() * 1500);
        window.setTimeout(() => sentEnd.current === i.id && (sentEnd.current = null), 6000);
      }
      if (blocked.current) return say("blocked");
      const pace = (rate: number) => Math.abs(p.getPlaybackRate() - rate) > 0.01 && p.setPlaybackRate(rate);
      if (!easing.current) pace(r.rate);
      if (!r.playing) {
        easing.current = 0;
        if (state === PLAYING) {
          told.current = Date.now();
          p.pauseVideo();
        }
        return say("paused");
      }
      if (own.current) return say("paused-here");
      if (away.current) return say("away");
      if (state === ENDED) return say("together");
      // The browser didn't let it start by itself.
      if ((state === -1 || state === 5 || state === PAUSED) && Date.now() - Math.max(loadedAt.current, told.current) > 5000) return say("tap");
      // A live stream has no fixed length to follow.
      if (!length) return say(state === PLAYING ? "together" : "loading");
      if (alone) {
        easing.current = 0;
        if (moving && Math.abs(target - current) > NEAR && Date.now() - Math.max(followed.current, told.current) > 1500) {
          followed.current = Date.now();
          alone(current);
        }
        return say(moving ? "together" : "loading");
      }
      const what = correction({ target: Math.min(target, length), current, moving, sinceSeek: Date.now() - seeked.current, tries: tries.current, easing: easing.current > 0 });
      if (moving && landing.current) {
        landing.current = false;
        const late = target - current;
        // Much later than that is an ad, not loading.
        if (Math.abs(late) < 6) lead.current = Math.min(3, Math.max(0, lead.current + late));
      }
      if ((what === "ok" || what === "ease") && moving) settled.current = true;
      if (what === "ease") {
        easing.current ||= Date.now();
        // Some devices can't change the speed. Then a jump has to do it.
        if (Date.now() - easing.current > 60_000) jump(p, target, true);
        else pace(r.rate + (target > current ? 0.25 : -0.25));
      } else if (easing.current && what === "ok") {
        easing.current = 0;
        pace(r.rate);
      }
      if (what === "seek") {
        tries.current++;
        calm.current = 0;
        jump(p, target, true);
      } else if (what === "ok" && ++calm.current > 20) tries.current = 0;
      say(what === "ok" ? "together" : "catching");
    };
    // The clock of the window with the player: the page behind it can be out of sight, and then its own clock is slow.
    const view = holder.current!.ownerDocument.defaultView!;
    const t = view.setInterval(step, 1000);
    const seen = () => {
      const p = player.current;
      if (!p) return;
      told.current = Date.now();
      if (asleep()) p.pauseVideo();
      else if (now.current.room.playing && !own.current && !away.current && !blocked.current) {
        jump(p, placeNow(now.current.room, now.current.serverNow()), true);
        p.playVideo();
      }
    };
    view.document.addEventListener("visibilitychange", seen);
    return () => {
      view.clearInterval(t);
      view.document.removeEventListener("visibilitychange", seen);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return <div ref={holder} style={{ height: "100%" }} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full" />;
}
