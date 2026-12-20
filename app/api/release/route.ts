import { NextResponse } from "next/server";
import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";
import { RELEASES, releasePost } from "@/lib/releases";
import { logSystem } from "@/lib/server/log";
import { readSettings } from "@/lib/chat";

/**
 * The MIMO bot. Open pages knock here once per version; the server posts the newest
 * release note in #updates if it isn't there yet. Nobody can choose what it says:
 * the text comes from lib/releases.ts in this deployment, and only the server's own
 * key can write as the bot. Preview deployments never post.
 */
export const dynamic = "force-dynamic";

const NUMBER = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";
let posted: string | null = null;

export async function POST() {
  const latest = RELEASES[0];
  if (!latest) return NextResponse.json({ ok: true, skipped: "no release" });
  if (process.env.VERCEL_ENV !== "production" && process.env.RELEASE_BOT_LOCAL !== "1") {
    return NextResponse.json({ ok: true, skipped: "not production" });
  }
  if (posted === latest.key) return NextResponse.json({ ok: true, key: latest.key, already: true });
  if (!getSupabaseAdminKey()) return NextResponse.json({ ok: false, error: "no server key" }, { status: 500 });

  const sb = createAdminClient();
  const { data: flag } = await sb.from("app_flags").select("value").eq("key", "community_settings").maybeSingle();
  if (!readSettings((flag as { value?: unknown } | null)?.value).updates_on) return NextResponse.json({ ok: true, skipped: "turned off" });
  // A marker remembers each release the bot has sent, so a post the developer deleted never comes back.
  const marker = `bot_release:${latest.key}`;
  const { data: sent, error: markErr } = await sb.from("app_flags").select("key").eq("key", marker).limit(1);
  if (markErr) return NextResponse.json({ ok: false, error: "read failed" }, { status: 500 });
  if (!sent?.length) {
    const { data: have, error: readErr } = await sb.from("announcements").select("id").eq("release_key", latest.key).limit(1);
    if (readErr) return NextResponse.json({ ok: false, error: "read failed" }, { status: 500 });
    if (!have?.length) {
      const { error } = await sb.from("announcements").insert(releasePost(latest, NUMBER ? `v${NUMBER}` : ""));
      // A second server that lost the race gets "duplicate": that is fine.
      if (error && error.code !== "23505") {
        await logSystem("error", "release", `Release note failed: ${latest.title}`, { key: latest.key });
        return NextResponse.json({ ok: false, error: "post failed" }, { status: 500 });
      }
      if (!error) await logSystem("info", "release", `New version live: ${latest.title}`, { key: latest.key, version: NUMBER ? `v${NUMBER}` : "" });
    }
    await sb.from("app_flags").upsert({ key: marker, value: { sent: true } }, { onConflict: "key", ignoreDuplicates: true });
  }
  posted = latest.key;
  return NextResponse.json({ ok: true, key: latest.key });
}
