"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/store/remote";
import { decodeBoard, EMPTY, SIZE } from "./shared";

/** Talks to the database for the pixel wall. Every write goes through a checked database function. */

export type WallMe = {
  signed_in: boolean;
  open: boolean;
  blocked?: boolean;
  mod?: boolean;
  pixels?: number;
  next_at?: string | null;
  placed?: number;
  right?: number;
};

export type WallQuestion =
  | {
      id: string;
      word: string;
      pos: string | null;
      options: string[];
      pixels: number;
    }
  | { full: true; pixels: number };

export type WallAnswer = {
  right: boolean;
  answer: number;
  pixels: number;
  wait_until: string | null;
};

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
    public kind:
      | "signin"
      | "blocked"
      | "closed"
      | "wait"
      | "fast"
      | "nopixels"
      | "noquestion"
      | "offline"
      | "other",
    message: string,
  ) {
    super(message);
  }
}

function toError(e: { message?: string; code?: string } | null): WallError {
  const m = (e?.message ?? "").toLowerCase();
  if (m.includes("sign in")) return new WallError("signin", "Sign in first.");
  if (m.includes("blocked"))
    return new WallError("blocked", "You can't draw on the wall.");
  if (m.includes("closed"))
    return new WallError("closed", "The wall is closed for now.");
  if (m === "wait" || m.startsWith("wait"))
    return new WallError("wait", "Wait a few seconds.");
  if (m.includes("too fast"))
    return new WallError("fast", "Wait a few seconds.");
  if (m.includes("no pixels"))
    return new WallError(
      "nopixels",
      "You have no pixels. Answer a question to get more.",
    );
  if (m.includes("no question"))
    return new WallError(
      "noquestion",
      "That question is old. Here is a new one.",
    );
  if (m.includes("fetch") || m.includes("network"))
    return new WallError("offline", "No connection. Try again.");
  return new WallError("other", "Something went wrong. Try again.");
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const sb = supabase();
  if (!sb) throw new WallError("offline", "No connection. Try again.");
  const { data, error } = await sb.rpc(fn, args ?? {});
  if (error) throw toError(error);
  return data as T;
}

export async function loadWall(): Promise<Uint8Array> {
  return decodeBoard(await rpc<string>("place_board"));
}

export const wallMe = () => rpc<WallMe>("place_me");
export const wallQuestion = () => rpc<WallQuestion>("place_question");
export const wallAnswer = (choice: number) =>
  rpc<WallAnswer>("place_answer", { p_choice: choice });
export const wallPlace = (x: number, y: number, color: number) =>
  rpc<{ pixels: number; next_at: string }>("place_pixel", {
    p_x: x,
    p_y: y,
    p_color: color,
  });
export const wallWho = (x: number, y: number) =>
  rpc<WallWho | null>("place_who", { p_x: x, p_y: y });
export const wallWipe = (x0: number, y0: number, x1: number, y1: number) =>
  rpc<number>("place_wipe", { p_x0: x0, p_y0: y0, p_x1: x1, p_y1: y1 });
export const wallBan = (user: string, undoHours = 24) =>
  rpc<number>("place_ban", {
    p_user: user,
    p_reason: null,
    p_undo_hours: undoHours,
  });
export const wallUnban = (user: string) =>
  rpc<null>("place_unban", { p_user: user });
export const wallBans = () => rpc<WallBan[]>("place_bans_list");

type Change = {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: { x?: number; y?: number; color?: number };
  old: { x?: number; y?: number };
};

/**
 * Keeps the wall live: every pixel anybody places comes in at once.
 * After a lost connection, or a long time in the background, the whole wall is read again.
 */
export function useLiveWall(
  onPixel: (x: number, y: number, color: number) => void,
  onReload: () => void,
) {
  const cb = useRef({ onPixel, onReload });
  cb.current = { onPixel, onReload };

  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    let joined = false;
    const ch = sb
      .channel("mimo-pixel-wall")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "place_pixels" },
        (p) => {
          const c = p as unknown as Change;
          if (c.eventType === "DELETE") {
            const { x, y } = c.old;
            if (x !== undefined && y !== undefined)
              cb.current.onPixel(x, y, EMPTY);
          } else {
            const { x, y, color } = c.new;
            if (x !== undefined && y !== undefined && color !== undefined)
              cb.current.onPixel(x, y, color);
          }
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          // The first join comes with the first read; later joins mean we were away.
          if (joined) cb.current.onReload();
          joined = true;
        }
      });

    let hiddenAt = 0;
    const vis = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 30_000)
        cb.current.onReload();
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      void sb.removeChannel(ch);
    };
  }, []);
}

export { SIZE };
