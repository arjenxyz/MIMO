"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_SETTINGS, chatError, readSettings, type ChatChannelRow, type CommunitySettings, type MemberRole, type Role } from "@/lib/chat";
import type { Category } from "@/lib/dock";
import { REASON_NAME, type Reason } from "@/lib/bot";

export type Account = { id: string; name: string; avatar: string | null; joined: string; developer: boolean; number?: number | null };
export type Timeout = { user_id: string; until: string; reason: string | null };

/** Everything the settings of The Dock show, read once and shared by its pages. */
export function useDock() {
  const [channels, setChannels] = useState<ChatChannelRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [given, setGiven] = useState<MemberRole[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [mutes, setMutes] = useState<Timeout[]>([]);
  const [settings, setSettings] = useState<CommunitySettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const load = useCallback(async () => {
    const sb = createClient();
    const [c, r, g, a, s, t, k] = await Promise.all([
      sb.from("chat_channels").select("id,name,topic,position,archived,read_role,write_role,category_id,slow,read_only").order("position").order("id"),
      sb.from("chat_roles").select("id,name,color,position,can_pin,can_moderate").order("position").order("id"),
      sb.from("chat_member_roles").select("user_id,role_id"),
      sb.rpc("announcement_members"),
      sb.from("app_flags").select("value").eq("key", "community_settings").maybeSingle(),
      sb.from("chat_timeouts").select("user_id,until,reason").gt("until", new Date().toISOString()),
      sb.from("chat_categories").select("id,name,position").order("position").order("id"),
    ]);
    setChannels((c.data as ChatChannelRow[]) ?? []);
    setCategories((k.data as Category[] | null) ?? []);
    setRoles((r.data as Role[]) ?? []);
    setGiven((g.data as MemberRole[]) ?? []);
    if (Array.isArray(a.data)) setAccounts(a.data as Account[]);
    setSettings(readSettings((s.data as { value?: unknown } | null)?.value));
    setMutes((t.data as Timeout[] | null) ?? []);
    setReady(true);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { channels, categories, roles, given, accounts, mutes, settings, ready, load };
}
export type Dock = ReturnType<typeof useDock>;

/** Runs one change; the answer is what went wrong, or null. */
export async function call(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = await createClient().rpc(fn, args);
  return error ? chatError(error.message) : null;
}

/** Puts one row a place higher or lower. Only rows whose number changes are in the answer. */
export function moved<T extends { id: string | number; position: number }>(list: T[], id: T["id"], by: number): T[] {
  const i = list.findIndex((x) => x.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return [];
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next.map((x, n) => ({ ...x, position: n + 1 })).filter((x) => list.find((y) => y.id === x.id)!.position !== x.position);
}

/** JUSTO's mutes say why. Before it came, the MIMO bot gave them. */
export const muteReason = (r: string | null) => {
  const m = /^(JUSTO|MIMO bot): (.*)$/.exec(r ?? "");
  return m ? `${m[1]}, ${REASON_NAME[m[2] as Reason] ?? "stopped messages"}` : (r ?? "");
};
export const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
