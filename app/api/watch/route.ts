import { NextResponse } from "next/server";
import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { youTubeId } from "@/lib/watch";

/**
 * A member suggests a video for the watch room. The title comes from YouTube here on the server,
 * never from the page, so nobody can write their own text into the list. YouTube only gets the
 * video id: nothing about the member.
 */
export const dynamic = "force-dynamic";

const no = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  if (!getSupabaseAdminKey()) return no("not ready", 500);
  const body = (await req.json().catch(() => null)) as { url?: unknown; room?: unknown } | null;
  const id = typeof body?.url === "string" && body.url.length < 500 ? youTubeId(body.url) : null;
  if (!id) return no("bad link");
  // A private room; the database checks that this member is in it.
  const room = typeof body?.room === "string" ? body.room : "main";
  if (!/^(main|[0-9a-f]{32})$/.test(room)) return no("no room");
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user) return no("sign in", 401);

  let info: { title?: unknown; author_name?: unknown };
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (r.status === 401 || r.status === 403) return no("not embeddable");
    if (r.status === 400 || r.status === 404) return no("no video");
    if (!r.ok) return no("no youtube", 502);
    info = await r.json();
  } catch {
    return no("no youtube", 502);
  }
  if (typeof info.title !== "string" || !info.title.trim()) return no("no video");
  const { data, error } = await createAdminClient().rpc("watch_suggest", { p_user: user.id, p_yt: id, p_title: info.title, p_author: typeof info.author_name === "string" ? info.author_name : "", p_room: room });
  if (error) return no(error.message);
  return NextResponse.json({ ok: true, id: data, title: info.title.slice(0, 200) });
}
