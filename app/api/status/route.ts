import { NextResponse } from "next/server";

/**
 * What every open page polls: which version is live and whether maintenance is on.
 * Always answered by the newest deployment, never from a cache.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
const NUMBER = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";

type Maintenance = { on: boolean; message: string | null; since: string | null };

async function maintenance(): Promise<Maintenance | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { on: false, message: null, since: null };
  try {
    const res = await fetch(`${url}/rest/v1/app_flags?key=eq.maintenance&select=value`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as { value?: Partial<Maintenance> }[];
    const v = rows[0]?.value ?? {};
    return { on: v.on === true, message: typeof v.message === "string" ? v.message : null, since: v.since ?? null };
  } catch {
    // Unknown: pages keep what they knew last.
    return null;
  }
}

export async function GET() {
  return NextResponse.json(
    { build: BUILD, number: NUMBER, maintenance: await maintenance() },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
