"use client";

import { useEffect, useRef } from "react";
import type React from "react";
import { supabase } from "@/lib/store/remote";
import { decodeBoard, SIZE } from "./shared";

/** Talks to the database for the pixel wall. Every write goes through a checked database function. */

export type WallMe = {
  signed_in: boolean;
  open: boolean;
  blocked?: boolean;
  mod?: boolean;
  pixels?: number;
  streak?: number;
  next_at?: string | null;
  placed?: number;
  right?: number;
};

export type WallQuestion =
  | { id: string; word: string; pos: string | null; options: string[]; pixels: number; streak: number }
  | { full: true; pixels: number };

export type WallAnswer = { right: boolean; answer: number; pixels: number; gain: number; streak: number; wait_until: string | null };

export type WallWho = {
  user_id: string | null;
  name: string | null;
  placed_at: string;
  color: number;
  day: number;
  blocked: boolean;
};

export type WallBan = {
  user_id: string;
  name: string | null;
  reason: string | null;
  banned_at: string;
};

/** A short reason in plain words, from a database error. */
export class WallError extends Error {
  constructor(
    public kind: "signin" | "blocked" | "closed" | "wait" | "fast" | "nopixels" | "noquestion" | "offline" | "other",
    message: string,
  ) {
    super(message);
  }
}

function toError(e: { message?: string; code?: string } | null): WallError {
  const m = (e?.message ?? "").toLowerCase();
  if (m.includes("sign in")) return new WallError("signin", "Sign in first.");
  if (m.includes("blocked")) return new WallError("blocked", "You can't draw on the wall.");
  if (m.includes("closed")) return new WallError("closed", "The wall is closed for now.");
  if (m === "wait" || m.startsWith("wait")) return new WallError("wait", "Wait a few seconds.");
  if (m.includes("too fast")) return new WallError("fast", "Wait a few seconds.");
  if (m.includes("no pixels")) return new WallError("nopixels", "You have no pixels. Answer a question to get more.");
  if (m.includes("no question")) return new WallError("noquestion", "That question is old. Here is a new one.");
  if (m.includes("fetch") || m.includes("network")) return new WallError("offline", "No connection. Try again.");
  return new WallError("other", "Something went wrong. Try again.");
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const sb = supabase();
  if (!sb) throw new WallError("offline", "No connection. Try again.");
  const { data, error } = await sb.rpc(fn, args ?? {});
  if (error) throw toError(error);
  return data as T;
}

export type WallSnapshot = { board: Uint8Array; last: number };

/** The whole wall and the number of the newest change in it. */
export async function loadWall(): Promise<WallSnapshot> {
  const r = await rpc<{ board: string; last: number }>("place_snapshot");
  return { board: decodeBoard(r.board), last: Number(r.last) || 0 };
}

export const wallMe = () => rpc<WallMe>("place_me");
export const wallQuestion = () => rpc<WallQuestion>("place_question");
export const wallAnswer = (choice: number) => rpc<WallAnswer>("place_answer", { p_choice: choice });
export const wallPlace = (x: number, y: number, color: number) =>
  rpc<{ pixels: number; next_at: string }>("place_pixel", {
    p_x: x,
    p_y: y,
    p_color: color,
  });
export const wallWho = (x: number, y: number) => rpc<WallWho | null>("place_who", { p_x: x, p_y: y });
export const wallWipe = (x0: number, y0: number, x1: number, y1: number) => rpc<number>("place_wipe", { p_x0: x0, p_y0: y0, p_x1: x1, p_y1: y1 });
export const wallBan = (user: string, undoHours = 24) =>
  rpc<number>("place_ban", {
    p_user: user,
    p_reason: null,
    p_undo_hours: undoHours,
  });
export const wallUnban = (user: string) => rpc<null>("place_unban", { p_user: user });
export const wallBans = () => rpc<WallBan[]>("place_bans_list");

/**
 * Keeps the wall up to date: every few seconds it asks what changed since the last look
 * (one small answer for any number of new pixels, which keeps the free plan happy).
 * After a long time in the background, or too many changes, the whole wall is read again.
 */
export function useWallUpdates(last: React.MutableRefObject<number>, onChanges: (changes: string) => void, onReload: () => void, every = 2500) {
  const cb = useRef({ onChanges, onReload });
  cb.current = { onChanges, onReload };

  useEffect(() => {
    if (!supabase()) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let hiddenAt = 0;

    async function tick() {
      timer = null;
      if (stop || document.hidden) return;
      try {
        const r = await rpc<{ reset?: boolean; last?: number; changes?: string }>("place_since", { p_after: last.current });
        if (r.reset) cb.current.onReload();
        else {
          if (r.changes) cb.current.onChanges(r.changes);
          if (r.last) last.current = Math.max(last.current, Number(r.last));
        }
      } catch {
        // Try again next time.
      }
      if (!stop && !document.hidden) timer = setTimeout(tick, every);
    }

    const vis = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        if (timer) clearTimeout(timer);
        timer = null;
      } else {
        if (hiddenAt && Date.now() - hiddenAt > 5 * 60_000) cb.current.onReload();
        if (!timer) timer = setTimeout(tick, 200);
      }
    };
    document.addEventListener("visibilitychange", vis);
    timer = setTimeout(tick, every);
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [last, every]);
}

export { SIZE };
