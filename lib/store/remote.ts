"use client";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { SAMPLE_DET, SAMPLE_PACK, type DetItem } from "@/lib/content/sample";
import type { Entry, Pack, PackMeta, PackVisibility } from "@/lib/content/types";
import type { ReviewEntry } from "@/lib/engine/types";

/** False in local development without Supabase keys: the app runs on sample content. */
export const hasBackend = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!hasBackend) return null;
  client ??= createClient();
  return client;
}

export async function currentUser(): Promise<User | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

// --- official packs ------------------------------------------------------------

function sampleMeta(): PackMeta {
  const meta: PackMeta = { ...SAMPLE_PACK };
  delete (meta as Partial<Pack>).entries;
  delete (meta as Partial<Pack>).senseIds;
  return meta;
}

/** Official packs that have at least one live word, in natural order (list 2 before list 10). */
export async function officialPacks(): Promise<PackMeta[]> {
  const sb = supabase();
  if (!sb) return [sampleMeta()];
  const { data, error } = await sb
    .from("packs")
    .select("id, name, description, color, version, updated_at, pack_items(count)")
    .eq("kind", "official");
  if (error) throw error;
  const list = (data ?? [])
    .map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      color: p.color,
      kind: "official" as const,
      version: p.version,
      updatedAt: p.updated_at,
      count: (p.pack_items as unknown as { count: number }[])?.[0]?.count ?? 0,
    }))
    .filter((p) => p.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "tr", { numeric: true }));
  // Until the first real words are ready, offer the built-in sample so a new
  // learner is never stuck.
  return list.length ? list : [sampleMeta()];
}

/** Which of these official pack ids the server still has. A list that was
 *  retired (its packs deleted) is missing here, so devices can drop it. */
export async function existingOfficialIds(ids: string[]): Promise<Set<string>> {
  const sb = supabase();
  if (!sb || !ids.length) return new Set(ids);
  const { data, error } = await sb.from("packs").select("id").eq("kind", "official").in("id", ids);
  if (error) throw error;
  return new Set((data ?? []).map((p) => p.id as string));
}

export async function downloadPack(meta: PackMeta): Promise<Pack> {
  const sb = supabase();
  if (!sb || meta.id === SAMPLE_PACK.id) return SAMPLE_PACK;
  const { data, error } = await sb.rpc("pack_entries", { p_pack: meta.id });
  if (error) throw error;
  const body = data as { senseIds: string[]; entries: Entry[] };
  return { ...meta, senseIds: body.senseIds, entries: body.entries, count: body.senseIds.length };
}

/** Packs other learners published. Adding one copies it to this device. */
export async function libraryPacks(query = "", offset = 0): Promise<PackMeta[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data, error } = await sb.rpc("pack_library", { p_query: query.slice(0, 60), p_limit: 30, p_offset: offset });
  if (error) throw error;
  return ((data ?? []) as {
    id: string; name: string; description: string; color: string; version: number; updated_at: string;
    author: string; count: number; installs: number; share_code: string | null;
  }[]).map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    color: p.color,
    kind: "user" as const,
    author: p.author,
    version: p.version,
    updatedAt: p.updated_at,
    count: Number(p.count),
    installs: p.installs,
    shareCode: p.share_code,
    visibility: "public" as const,
  }));
}

/** Counts an install. Failure is ignored: the pack is already on the device. */
export async function noteInstall(packId: string) {
  const sb = supabase();
  if (!sb) return;
  await sb.rpc("note_install", { p_pack: packId }).then(undefined, () => undefined);
}

export async function sharedPack(code: string): Promise<Pack | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("shared_pack", { p_code: code });
  if (error) throw error;
  if (!data) return null;
  const d = data as PackMeta & { senseIds: string[]; entries: Entry[] };
  return { ...d, kind: "user", count: d.senseIds.length };
}

// --- user packs -----------------------------------------------------------------

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newShareCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/**
 * Saves a user pack to the account. "link" makes it readable with its code,
 * "public" also lists it in the pack library.
 */
export async function publishPack(pack: Pack, visibility: PackVisibility = pack.visibility ?? "private"): Promise<Pack> {
  const sb = supabase();
  const user = await currentUser();
  if (!sb || !user) throw new Error("Paketi kaydetmek için giriş yapmalısın.");
  const shared = visibility !== "private";
  const shareCode = shared ? pack.shareCode || newShareCode() : pack.shareCode ?? null;
  if (shared) {
    // The name shown on shared packs. Kept short; the learner can change it in settings later.
    const name = String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").trim().split(/\s+/)[0] || null;
    await sb.from("learners").upsert({ id: user.id, display_name: name }, { onConflict: "id" }).then(undefined, () => undefined);
  }
  const { error } = await sb.from("packs").upsert({
    id: pack.id,
    owner_id: user.id,
    kind: "user",
    name: pack.name,
    description: pack.description,
    color: pack.color,
    visibility,
    share_code: shareCode,
    version: pack.version,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  await sb.from("pack_items").delete().eq("pack_id", pack.id);
  const bySense = new Map(pack.entries.flatMap((e) => e.senses.map((s) => [s.id, e] as const)));
  const rows = pack.senseIds.map((senseId, i) => {
    const entry = bySense.get(senseId)!;
    const custom = entry.quality === "user";
    return {
      pack_id: pack.id,
      position: i + 1,
      sense_id: custom ? null : senseId,
      custom: custom ? entry : null,
      lemma: entry.lemma,
    };
  });
  for (let i = 0; i < rows.length; i += 500) {
    const { error: e } = await sb.from("pack_items").insert(rows.slice(i, i + 500));
    if (e) throw e;
  }
  return { ...pack, shareCode, visibility };
}

export async function deleteRemotePack(id: string) {
  const sb = supabase();
  if (!sb) return;
  await sb.from("packs").delete().eq("id", id);
}

/** Looks a word up in the shared dictionary. */
export async function lookupWord(lemma: string): Promise<Entry | null> {
  const sb = supabase();
  const key = lemma.trim().toLowerCase();
  if (!sb) return SAMPLE_PACK.entries.find((e) => e.lemma === key) ?? null;
  const { data } = await sb.from("lexemes").select("id").eq("lemma", key).limit(1).maybeSingle();
  if (!data) return null;
  const { data: res } = await sb.rpc("entry_by_id", { p_id: data.id });
  return (res as Entry) ?? null;
}

/** Puts a missing word in the generation queue. Signed-in only. */
export async function requestWord(lemma: string): Promise<"queued" | "exists" | "offline"> {
  const sb = supabase();
  if (!sb) return "offline";
  const { data, error } = await sb.rpc("request_word", { p_lemma: lemma });
  if (error) throw error;
  return data as "queued" | "exists";
}

export async function reportEntry(senseId: string, field: string, reason: string, device: string) {
  const sb = supabase();
  if (!sb) return;
  await sb.rpc("report_entry", { p_sense: senseId, p_field: field, p_reason: reason, p_device: device });
}

// --- reviews -------------------------------------------------------------------

export async function pushReviews(userId: string, rows: ReviewEntry[]): Promise<string[]> {
  const sb = supabase();
  if (!sb || !rows.length) return [];
  const payload = rows.map((r) => ({
    id: r.id,
    user_id: userId,
    sense_id: r.senseId,
    facet: r.facet,
    grade: r.grade,
    correct: r.correct,
    answer: r.answer?.slice(0, 200) ?? null,
    ms: Math.round(r.ms),
    reviewed_at: r.reviewedAt,
    device_id: r.deviceId,
  }));
  const done: string[] = [];
  for (let i = 0; i < payload.length; i += 500) {
    const chunk = payload.slice(i, i + 500);
    const { error } = await sb.from("review_log").upsert(chunk, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
    done.push(...chunk.map((c) => c.id));
  }
  return done;
}

export async function pullReviews(since: string | null): Promise<ReviewEntry[]> {
  const sb = supabase();
  if (!sb) return [];
  const out: ReviewEntry[] = [];
  for (let from = 0; ; from += 1000) {
    let q = sb
      .from("review_log")
      .select("id, sense_id, facet, grade, correct, answer, ms, reviewed_at, device_id, received_at")
      .order("received_at")
      .range(from, from + 999);
    if (since) q = q.gt("received_at", since);
    const { data, error } = await q;
    if (error) throw error;
    for (const r of data ?? []) {
      out.push({
        id: r.id,
        senseId: r.sense_id,
        facet: r.facet,
        grade: r.grade,
        correct: r.correct,
        answer: r.answer ?? undefined,
        ms: r.ms,
        reviewedAt: r.reviewed_at,
        deviceId: r.device_id,
      });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}

// --- DET pool ---------------------------------------------------------------------

export async function detItems(kind: DetItem["kind"], limit = 30): Promise<DetItem[]> {
  const sb = supabase();
  if (!sb) return SAMPLE_DET.filter((d) => d.kind === kind);
  const { data, error } = await sb
    .from("det_items")
    .select("id, kind, title, body, answers, cefr, set_date")
    .eq("kind", kind)
    .order("set_date", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const rows = (data ?? []).map((d) => ({ ...d, setDate: d.set_date }) as DetItem);
  return rows.length ? rows : SAMPLE_DET.filter((d) => d.kind === kind);
}
