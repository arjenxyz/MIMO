import { createAdminClient, getSupabaseAdminKey } from "@/lib/supabase/admin";

export type LogLevel = "info" | "warn" | "error";

const BUILD = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? null;

/**
 * One line in #system-logs. Only the server writes here and only the developer reads it.
 * Never pass a secret, an email or a token in the message or the detail.
 * A failed write is ignored: logging must never break the thing it records.
 */
export async function logSystem(level: LogLevel, source: string, message: string, detail: Record<string, unknown> = {}) {
  if (!getSupabaseAdminKey()) return;
  try {
    await createAdminClient()
      .from("system_logs")
      .insert({ level, source: source.slice(0, 40), message: message.slice(0, 1000) || "(empty)", detail, build: BUILD });
  } catch {}
}
