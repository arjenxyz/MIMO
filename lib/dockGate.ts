"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { DOCK_RULES_VERSION } from "./dockRules";

/** Has this member accepted the rules of The Dock? The server decides; this only remembers the answer. */
export type Gate = "loading" | "out" | "in" | "error";
const KEY = "mimo.dockIn";
let account: string | null = null;
let state: Gate = "loading";
const subs = new Set<() => void>();
const set = (s: Gate) => {
  state = s;
  subs.forEach((f) => f());
};
const mark = (id: string) => `${id}:${DOCK_RULES_VERSION}`;
const keep = (on: boolean) => {
  try {
    if (on && account) localStorage.setItem(KEY, mark(account));
    else localStorage.removeItem(KEY);
  } catch {}
};

export async function checkDockGate() {
  const id = account;
  if (!id) return;
  if (state === "error") set("loading");
  const { data, error } = await createClient().rpc("dock_in");
  if (id !== account) return;
  // Offline: whoever was in stays in; the server still checks everything.
  if (error || typeof data !== "boolean") return void (state === "loading" && set("error"));
  keep(data);
  set(data ? "in" : "out");
}

/** Null when it worked, or what to say. */
export async function acceptDockRules(): Promise<string | null> {
  const { error } = await createClient().rpc("dock_accept", { p_version: DOCK_RULES_VERSION });
  if (error) return error.message.includes("old rules") ? "The rules have changed. Load the page again to read the new ones." : "That didn’t work. Check your connection and try again.";
  keep(true);
  set("in");
  return null;
}

/** Tells the gate who is signed in. Call it once, near the top of the app. */
export function useDockAccount(id: string | null) {
  useEffect(() => {
    if (account === id) return;
    account = id;
    let known = false;
    try {
      known = id !== null && localStorage.getItem(KEY) === mark(id);
    } catch {}
    set(known ? "in" : "loading");
    if (id) void checkDockGate().catch(() => state === "loading" && set("error"));
  }, [id]);
}
export const useDockGate = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    () => state,
    () => "loading" as Gate,
  );
