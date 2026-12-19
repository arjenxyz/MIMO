"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import * as remote from "@/lib/store/remote";
import { LIVE_LAST, devTestRoom } from "@/lib/live/client";
import { buildLiveQuestions } from "@/lib/live/questions";
import { Icon } from "../../ui/Icon";

/** Builds ten hard questions from two random Oxford parts and opens the test room 123456 with them. */
export async function openTestRoom(): Promise<string> {
  const list = (await remote.officialPacks()).filter((m) => !m.locked && /^ox3000-/.test(m.id));
  const parts = [...list].sort(() => Math.random() - 0.5).slice(0, 2);
  const packs = await Promise.all(parts.map((m) => remote.downloadPack(m)));
  const qs = buildLiveQuestions(packs, 10, { level: "hard" });
  const seconds = 20;
  const r = await devTestRoom(qs, seconds);
  try {
    sessionStorage.setItem(`mimo.live.host.${r.room}`, r.key);
    sessionStorage.setItem(LIVE_LAST, JSON.stringify({ title: "Test room", qs, seconds, test: true }));
  } catch {
    // The key also goes in the address.
  }
  return `/live/host?room=${r.room}#${r.key}`;
}

/** The test room in the developer panel: code 123456, twelve bots, opened (and reset) from here. */
export function TestRoom() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setErr(null);
    try {
      router.push(await openTestRoom());
    } catch (e) {
      setErr(
        e instanceof Error && e.message === "not allowed" ? "Only a developer can open the test room." : "The test room couldn’t open. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <section className="rise card p-5" aria-labelledby="testroom-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded-lg bg-hl px-2.5 py-1 font-mono text-[15px] font-bold tracking-widest">123456</span>
          <div className="min-w-0">
            <h2 id="testroom-title" className="font-semibold">
              Live game test room
            </h2>
            <p className="text-[13px] text-mute">12 bots play along. Join with code 123456 on any phone. Opening it again starts it fresh.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void open()}
          disabled={busy}
          className="tap press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line px-3 text-[14px] font-medium hover:bg-soft disabled:opacity-50"
        >
          <Icon name="refresh" size={16} className={busy ? "animate-spin" : ""} /> {busy ? "Opening…" : "Open and reset"}
        </button>
      </div>
      {err && (
        <p className="mt-3 text-[13.5px] text-bad" role="alert">
          {err}
        </p>
      )}
    </section>
  );
}
