import { NextResponse } from "next/server";
import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Some networks never let two devices meet. Then their sound, still locked, goes through Cloudflare's relay.
 * It gives the people in a voice room a pass for it that ends by itself. The key stays here on the server,
 * and Cloudflare hears nothing about who asks. Without a key in the settings, there is no relay.
 */
export const dynamic = "force-dynamic";

export async function POST() {
  const id = process.env.TURN_KEY_ID?.trim();
  const secret = process.env.TURN_KEY_API_TOKEN?.trim();
  const none = NextResponse.json({ iceServers: null }, { headers: { "Cache-Control": "no-store" } });
  if (!id || !secret || !getSupabaseAdminKey()) return none;
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: "sign in" }, { status: 401 });
  const { data: inside } = await createAdminClient().from("voice_members").select("id").eq("user_id", user.id).maybeSingle();
  if (!inside) return NextResponse.json({ error: "no room" }, { status: 403 });
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 6 * 3600 }),
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!r.ok) {
      console.error("voice relay: Cloudflare answered", r.status);
      return none;
    }
    const { iceServers } = (await r.json()) as { iceServers?: unknown };
    return Array.isArray(iceServers) ? NextResponse.json({ iceServers }, { headers: { "Cache-Control": "no-store" } }) : none;
  } catch {
    console.error("voice relay: Cloudflare can’t be reached");
    return none;
  }
}
