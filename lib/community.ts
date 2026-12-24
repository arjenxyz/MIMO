"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_SETTINGS, readSettings, type ChatChannelRow, type CommunitySettings, type MemberRole, type Role } from "./chat";
import type { Category } from "./dock";
import { setDockPicture } from "./dockThemePref";

const client = () => {
  try {
    return createClient();
  } catch {
    return null;
  }
};

/** Chat channels, roles and community settings, kept fresh while the page is open. */
export function useCommunity(): { channels: ChatChannelRow[] | null; categories: Category[]; roles: Role[]; given: MemberRole[]; settings: CommunitySettings; reload: () => void } {
  const [channels, setChannels] = useState<ChatChannelRow[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [given, setGiven] = useState<MemberRole[]>([]);
  const [settings, setSettings] = useState<CommunitySettings>(DEFAULT_SETTINGS);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const sb = client();
    if (!sb) return setChannels([]);
    let stop = false;
    const load = async () => {
      const [c, r, g, s, k] = await Promise.all([
        sb.from("chat_channels").select("id,name,topic,position,archived,read_role,write_role,category_id,slow,read_only").order("position").order("id"),
        sb.from("chat_roles").select("id,name,color,position,can_pin,can_moderate").order("position"),
        sb.from("chat_member_roles").select("user_id,role_id"),
        sb.from("app_flags").select("value").eq("key", "community_settings").maybeSingle(),
        sb.from("chat_categories").select("id,name,position").order("position").order("id"),
      ]);
      if (stop) return;
      // A lost connection does not empty the list, so the open channel stays open.
      if (c.error) setChannels((had) => had ?? []);
      else setChannels(((c.data as ChatChannelRow[] | null) ?? []).filter((x) => !x.archived));
      setCategories((k.data as Category[] | null) ?? []);
      setRoles((r.data as Role[] | null) ?? []);
      setGiven((g.data as MemberRole[] | null) ?? []);
      if (!s.error) {
        const next = readSettings((s.data as { value?: unknown } | null)?.value);
        setSettings(next);
        setDockPicture(next.picture);
      }
    };
    void load();
    const live = sb
      .channel(`community-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_channels" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_categories" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_member_roles" }, () => void load())
      .subscribe();
    return () => {
      stop = true;
      void sb.removeChannel(live);
    };
  }, [tick]);
  return { channels, categories, roles, given, settings, reload: () => setTick((t) => t + 1) };
}
