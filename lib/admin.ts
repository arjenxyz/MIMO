// Developer panel calls. Each one is checked again in the database: only a
// developer signed in with ArjenHub may run them.

import { supabase } from "./store/remote";
import type { LockReason, SectionKey } from "./locks";

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const sb = supabase();
  if (!sb) throw new Error("This copy of MIMO has no server.");
  const { data, error } = await sb.rpc(fn, args ?? {});
  if (error) throw new Error(error.code === "42501" ? "Your developer sign-in has ended. Sign in with ArjenHub again." : error.message);
  return data as T;
}

export type AdminUser = {
  id: string;
  email: string | null;
  name: string | null;
  avatar: string | null;
  provider: string;
  created_at: string;
  last_sign_in_at: string | null;
  daily_new: number | null;
  packs: number;
  reviews: number;
  reviews_7d: number;
  senses: number;
  last_review: string | null;
};

export type AdminPack = {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  version: number;
  updated_at: string | null;
  hidden: boolean;
  locked: boolean;
  lock_reason: LockReason | null;
  lock_note: string | null;
  locked_at: string | null;
  items: number;
  learners: number;
};

export type PackItem = {
  position: number;
  sense_id: string;
  lemma: string;
  pos: string | null;
  cefr: string | null;
  tr: string | null;
  status: string | null;
};
export type SenseHit = { sense_id: string; lemma: string; pos: string | null; cefr: string | null; tr: string | null; position: number };

export type PackPatch = Partial<{ name: string; description: string; hidden: boolean; locked: boolean; lock_reason: LockReason; lock_note: string }>;

export const users = () => call<AdminUser[]>("admin_users");
export const packs = () => call<AdminPack[]>("admin_packs");
export const updatePack = (id: string, patch: PackPatch) => call<AdminPack>("admin_pack_update", { p_id: id, p_patch: patch });
export const createPack = (name: string, description?: string) =>
  call<AdminPack>("admin_pack_create", { p_name: name, p_description: description || null });
export const packItems = (id: string) => call<PackItem[]>("admin_pack_items", { p_id: id });
export const searchSenses = (q: string) => call<SenseHit[]>("admin_search_senses", { p_q: q });
export const addToPack = (id: string, senseId: string) => call<PackItem[]>("admin_pack_add", { p_id: id, p_sense_id: senseId });
export const removeFromPack = (id: string, senseId: string) => call<PackItem[]>("admin_pack_remove", { p_id: id, p_sense_id: senseId });
export const setSection = (key: SectionKey, locked: boolean, reason?: LockReason, note?: string) =>
  call<Record<string, unknown>>("admin_set_module", { p_key: key, p_locked: locked, p_reason: reason ?? null, p_note: note || null });

export const feedback = (status?: import("./feedback").FeedbackStatus) =>
  call<import("./feedback").FeedbackItem[]>("admin_feedback", { p_status: status ?? null, p_limit: 500 });
export const setFeedback = (id: number, status: import("./feedback").FeedbackStatus, note?: string) =>
  call<unknown>("admin_feedback_set", { p_id: id, p_status: status, p_note: note || null });

// --- account tools (server route; the server checks the developer sign-in again) ---

export type AccountTools = {
  banned: string[];
  developers: string[];
  emails: { pattern: string; note: string | null; added_at: string }[];
  log: { id: number; action: string; target_name: string | null; target_pattern: string | null; done_by_email: string | null; at: string }[];
};

async function accounts<T>(init?: { method: "POST"; body: Record<string, unknown> }): Promise<T> {
  const sb = supabase();
  const token = (await sb?.auth.getSession())?.data.session?.access_token;
  if (!token) throw new Error("Your developer sign-in has ended. Sign in with ArjenHub again.");
  const res = await fetch("/api/admin/accounts", {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, ...(init ? { "Content-Type": "application/json" } : {}) },
    body: init ? JSON.stringify(init.body) : undefined,
  });
  const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string } & T;
  if (!res.ok || !out.ok) {
    const why = out.error ?? "";
    throw new Error(
      why === "developers only"
        ? "Your developer sign-in has ended. Sign in with ArjenHub again."
        : why === "developer account"
          ? "A developer account can’t be changed here."
          : why === "covers developer"
            ? "That would block a developer email."
            : why === "bad pattern"
              ? "Write a full email, or a domain starting with @, like @school.edu."
              : "It didn’t work. Nothing changed. Try again.",
    );
  }
  return out;
}

export const accountTools = () => accounts<AccountTools>();
export const accountAction = (body: {
  action: "delete" | "ban" | "unban" | "email_ban" | "email_unban";
  userId?: string;
  pattern?: string;
  confirm?: string;
  blockEmail?: boolean;
}) =>
  accounts<{ banned?: number }>({ method: "POST", body });
