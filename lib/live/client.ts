"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/store/remote";
import type { LiveQuestion } from "./questions";

export type LiveState = "lobby" | "question" | "reveal" | "board" | "done";

export type LiveView = {
  state: LiveState;
  code: string;
  title: string;
  locked: boolean;
  /** Why a finished game ended: host_left when the game screen went away. */
  ended?: string | null;
  /** The lasting test room (code 123456) with bots. */
  test?: boolean;
  index: number;
  total: number;
  seconds: number;
  startedAt: number | null;
  now: number;
  question: { p: string; o: string[]; a: number | null } | null;
  answered: number;
  counts: number[] | null;
  players: { id: string; nick: string; score: number }[];
  me: {
    nick: string;
    score: number;
    kicked: boolean;
    rank: number;
    answer: { choice: number; correct: boolean | null; points: number | null; ms?: number | null } | null;
  } | null;
  /** Once a question is shown: the three quickest right answers, quickest first. */
  fastest?: { nick: string; ms: number }[] | null;
  /** At the end: the three players with the quickest right answers on average. */
  speedy?: { nick: string; ms: number; right: number }[] | null;
  /** Only on the board: removed players it can let back in. */
  banned?: { id: string; nick: string }[];
};

export type HostAction = "start" | "next" | "reveal" | "board" | "end" | "kick" | "unban" | "lock" | "unlock" | "away";

/** What went wrong, as a code the screens turn into words. */
export class LiveError extends Error {}

function sb() {
  const c = supabase();
  if (!c) throw new LiveError("offline");
  return c;
}

function codeOf(e: { message?: string } | null) {
  const m = e?.message ?? "";
  for (const k of [
    "banned",
    "no_room",
    "ended",
    "locked",
    "full",
    "nick_taken",
    "nick_length",
    "nick_chars",
    "nick_bad",
    "not the host",
    "closed",
    "too many rooms",
  ])
    if (m.includes(k)) return k;
  return "error";
}

/**
 * Gives up on a request after `ms`. On a weak school network a request can hang without
 * ever failing; without this, one hung request stops the board (or a phone) from updating.
 */
function giveUpAfter(ms: number): AbortSignal | undefined {
  if (typeof AbortController === "undefined") return undefined;
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

export async function createRoom(title: string, questions: LiveQuestion[], seconds: number) {
  const { data, error } = await sb().rpc("live_create", { p_title: title, p_questions: questions, p_seconds: seconds });
  if (error) throw new LiveError(codeOf(error));
  return data as { room: string; code: string; key: string };
}

export async function hostAction(room: string, key: string, action: HostAction, player?: string) {
  const { data, error } = await sb()
    .rpc("live_host", { p_room: room, p_key: key, p_action: action, p_player: player ?? null })
    .abortSignal(giveUpAfter(8000)!);
  if (error) throw new LiveError(codeOf(error));
  return data as LiveView;
}

/** A random id kept on this phone, so a removed player can't join the same game again. */
export function liveDevice() {
  try {
    let id = localStorage.getItem("mimo.live.device");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("mimo.live.device", id);
    }
    return id;
  } catch {
    return null;
  }
}

export async function joinRoom(code: string, nick: string) {
  const { data, error } = await sb().rpc("live_join", { p_code: code, p_nick: nick, p_device: liveDevice() });
  if (error) throw new LiveError(codeOf(error));
  return data as { room: string; player: string; token: string; nick: string };
}

export async function sendAnswer(player: string, token: string, q: number, choice: number) {
  const { error } = await sb()
    .rpc("live_answer", { p_player: player, p_token: token, p_q: q, p_choice: choice })
    .abortSignal(giveUpAfter(10000)!);
  if (error) throw new LiveError(codeOf(error));
}

async function fetchView(room: string, player?: string, token?: string, hostKey?: string) {
  const { data, error } = hostKey
    ? await sb().rpc("live_host_view", { p_room: room, p_key: hostKey }).abortSignal(giveUpAfter(8000)!)
    : await sb()
        .rpc("live_view", { p_room: room, p_player: player ?? null, p_token: token ?? null })
        .abortSignal(giveUpAfter(8000)!);
  if (error) throw new LiveError(codeOf(error));
  return data as LiveView | null;
}

/** The server lets this many players into one room. */
export const LIVE_MAX_PLAYERS = 60;

/**
 * Follows a room: asks for its state now and then, and at once whenever the board
 * says something changed. Only the board sends that signal, once per step of the
 * game, so a full room costs one message per phone per step, not one per answer.
 * While the signal works, the asking slows to `whenLive` ms; if it stops (a busy
 * network or a full realtime quota), the room is still followed every `every` ms.
 * `clock()` is the server's time.
 */
export function useLiveRoom(room: string | null, who?: { player: string; token: string }, every = 2000, hostKey?: string, whenLive = every) {
  const [view, setView] = useState<LiveView | null | undefined>(undefined);
  const offset = useRef(0);
  const channel = useRef<RealtimeChannel | null>(null);
  const busy = useRef(false);
  const again = useRef(false);
  const live = useRef(false);
  const last = useRef(0);
  const player = who?.player;
  const token = who?.token;

  const refresh = useCallback(async () => {
    if (!room) return;
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    last.current = Date.now();
    try {
      const v = await fetchView(room, player, token, hostKey);
      if (v) offset.current = v.now - Date.now();
      setView(v);
    } catch {
      // Offline for a moment: the next round tries again.
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        void refresh();
      }
    }
  }, [room, player, token, hostKey]);

  useEffect(() => {
    if (!room) return;
    void refresh();
    const t = setInterval(() => {
      if (!live.current || Date.now() - last.current >= whenLive - 50) void refresh();
    }, every);
    const c = supabase();
    if (c) {
      channel.current = c
        .channel(`live-${room}`, { config: { broadcast: { self: false } } })
        .on("broadcast", { event: "sync" }, () => void refresh())
        .subscribe((status) => {
          live.current = status === "SUBSCRIBED";
        });
    }
    return () => {
      clearInterval(t);
      if (channel.current && c) void c.removeChannel(channel.current);
      channel.current = null;
      live.current = false;
    };
  }, [room, refresh, every, whenLive]);

  /** Tell the phones in the room to look again. Only the board calls this. */
  const ping = useCallback(() => {
    void channel.current?.send({ type: "broadcast", event: "sync", payload: {} });
  }, []);

  const clock = useCallback(() => Date.now() + offset.current, []);

  return { view, setView, refresh, ping, clock };
}

/** Seconds left on the open question, by the server's clock. */
export function secondsLeft(view: LiveView, now: number) {
  if (view.state !== "question" || !view.startedAt) return 0;
  return Math.min(view.seconds, Math.max(0, view.seconds - (now - view.startedAt) / 1000));
}

/** The countdown before the first question, in seconds (the server sets the same). */
export const LIVE_COUNTDOWN = 4;

/**
 * Seconds until the first question opens. Every screen counts down from the server's clock.
 * Only the first question has a countdown: later questions open at once, and a screen whose
 * clock runs a little behind the server must not flash "get ready" between them.
 */
export function startsIn(view: LiveView, now: number) {
  if (view.state !== "question" || !view.startedAt || view.index !== 0) return 0;
  return Math.max(0, (view.startedAt - now) / 1000);
}

/** The four answer colours and shapes, the same on the board and the phones. */
export const CHOICE_STYLE = [
  { bg: "bg-co text-white", shape: "▲", soft: "bg-co/15" },
  { bg: "bg-hl text-ink", shape: "◆", soft: "bg-hl/50" },
  { bg: "bg-ok text-white", shape: "●", soft: "bg-ok/20" },
  { bg: "bg-bad text-white", shape: "■", soft: "bg-bad/20" },
] as const;

/** 2345 → "2.3 s". */
export function secs(ms: number) {
  return `${(ms / 1000).toFixed(1)} s`;
}

/** What the board keeps in this tab: the room it runs and the last game's questions, for "Play again". */
export const LIVE_CURRENT = "mimo.live.current";
export const LIVE_LAST = "mimo.live.last";

/**
 * The game screen is going (tab closed, reload, left the page). Sent so that it still
 * arrives while the page unloads. Unless the screen comes back within a few seconds,
 * the game ends for everyone.
 */
export function hostAway(room: string, key: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return;
  try {
    void fetch(`${url}/rest/v1/rpc/live_host`, {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json", apikey: anon, Authorization: `Bearer ${anon}` },
      body: JSON.stringify({ p_room: room, p_key: key, p_action: "away", p_player: null }),
    }).catch(() => {});
  } catch {
    // The 90-second rule ends the game anyway.
  }
}

/** Opens (or resets) the test room 123456 with bots. Developers only; the server checks. */
export async function devTestRoom(questions: LiveQuestion[], seconds: number) {
  const { data, error } = await sb().rpc("dev_test_room", { p_questions: questions, p_seconds: seconds });
  if (error) throw new LiveError(error.message?.includes("not allowed") ? "not allowed" : codeOf(error));
  return data as { room: string; code: string; key: string };
}

/** Opens (or resets) the test room 123456 with bots for a detective case. Developers only; the server checks. */
export async function devCaseRoom(title: string, questions: LiveQuestion[], seconds: number) {
  const { data, error } = await sb().rpc("dev_case_room", { p_title: title, p_questions: questions, p_seconds: seconds });
  if (error) throw new LiveError(error.message?.includes("not allowed") ? "not allowed" : codeOf(error));
  return data as { room: string; code: string; key: string };
}

/** "A1 · Parts 1, 2, 3, 4, 6" → "A1 · Parts 1–4, 6": runs of part numbers read as ranges. */
export function compactTitle(title: string) {
  return title.replace(/\d+(?:, \d+)+/g, (list) => {
    const nums = list.split(", ").map(Number);
    const out: string[] = [];
    for (let i = 0; i < nums.length; ) {
      let j = i;
      while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
      out.push(j - i >= 2 ? `${nums[i]}–${nums[j]}` : nums.slice(i, j + 1).join(", "));
      i = j + 1;
    }
    return out.join(", ");
  });
}
