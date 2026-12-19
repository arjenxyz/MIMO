"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PackMeta } from "@/lib/content/types";
import * as remote from "@/lib/store/remote";
import { createRoom } from "@/lib/live/client";
import { buildLiveQuestions } from "@/lib/live/questions";
import { LEVELS, oxford, type LevelId } from "../drill/source";
import { Marker } from "../ui/Scribble";
import { Icon } from "../ui/Icon";
import { LEVEL_TINT } from "../ui/setup/SetupBits";
import { CardsSpot } from "../ui/art/Art";

const COUNTS = [10, 15, 20];
const SECONDS = [10, 20, 30];

/** The board opens a live game: pick a pack, how many questions and how much time. */
export default function LiveSetup() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<PackMeta[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [level, setLevel] = useState<LevelId>("a1");
  const [packId, setPackId] = useState<string | null>(null);
  const [count, setCount] = useState(10);
  const [seconds, setSeconds] = useState(20);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    remote
      .officialPacks()
      .then((l) => setCatalog(l.filter((m) => !m.locked)))
      .catch(() => setFailed(true));
  }, []);

  const parts = useMemo(
    () =>
      (catalog ?? [])
        .map((meta) => ({ meta, ox: oxford(meta.id) }))
        .filter((x) => x.ox?.level === level)
        .sort((a, b) => a.ox!.part - b.ox!.part),
    [catalog, level],
  );

  async function open() {
    const meta = parts.find((p) => p.meta.id === packId)?.meta;
    if (!meta) return;
    setBusy(true);
    setErr(null);
    try {
      const pack = await remote.downloadPack(meta);
      const qs = buildLiveQuestions(pack, count);
      if (qs.length < 1) throw new Error("empty");
      const ox = oxford(meta.id)!;
      const title = `${LEVELS.find((l) => l.id === ox.level)!.name} · Part ${ox.part}`;
      const r = await createRoom(title, qs, seconds);
      try {
        sessionStorage.setItem(`mimo.live.host.${r.room}`, r.key);
      } catch {
        // Private mode: the key also goes in the address below.
      }
      router.push(`/live/host?room=${r.room}#${r.key}`);
    } catch {
      setErr("The game couldn’t start. Check the internet and try again.");
      setBusy(false);
    }
  }

  return (
    <div lang="en" className="flex flex-col gap-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3">
        <div className="min-w-0">
          <p className="rise label">For the class board</p>
          <h1 className="rise headword mt-1 text-[36px] leading-[1.05] sm:text-[48px]" style={{ animationDelay: "60ms" }}>
            <Marker>Live game</Marker>
          </h1>
          <p className="rise mt-3 max-w-[440px] text-[16px] leading-relaxed text-mute" style={{ animationDelay: "120ms" }}>
            Open a game on the board. Students join on their phones with a code and a nickname. No account needed.
          </p>
        </div>
        <div className="rise w-[104px] -rotate-3 rounded-2xl border-2 border-ink bg-hl/50 p-3 sm:w-[150px]" style={{ animationDelay: "90ms" }}>
          <CardsSpot className="w-full" />
        </div>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="-rotate-1 font-hand text-[23px] font-semibold leading-none text-co">1. choose the words</h2>
        <div role="tablist" aria-label="Level" className="grid grid-cols-4 gap-2">
          {LEVELS.map((l, i) => (
            <button
              key={l.id}
              type="button"
              role="tab"
              aria-selected={level === l.id}
              onClick={() => {
                setLevel(l.id);
                setPackId(null);
              }}
              className={`tap press min-h-[52px] rounded-2xl border-2 text-[17px] font-bold transition-transform ${
                level === l.id
                  ? `border-ink ${LEVEL_TINT[l.id]} ${i % 2 ? "rotate-1" : "-rotate-1"}`
                  : "border-line bg-paper text-mute hover:border-ink/40"
              }`}
            >
              {l.name}
            </button>
          ))}
        </div>
        {failed ? (
          <p className="text-bad">The packs didn’t load. Check the internet.</p>
        ) : catalog === null ? (
          <p className="font-hand text-[19px] text-mute">loading the packs…</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Pack">
            {parts.map(({ meta, ox }) => (
              <button
                key={meta.id}
                type="button"
                role="radio"
                aria-checked={packId === meta.id}
                onClick={() => setPackId(meta.id)}
                className={`tap press flex min-h-[64px] flex-col items-center justify-center rounded-2xl border-2 ${
                  packId === meta.id ? "border-ink bg-hl shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]" : "border-line bg-paper hover:border-ink/40"
                }`}
              >
                <span className="text-[16px] font-bold">Part {ox!.part}</span>
                <span className="text-[12px] text-mute">{meta.words || meta.count} words</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {[
          { title: "2. how many questions", list: COUNTS, value: count, set: setCount, unit: "" },
          { title: "3. time for each", list: SECONDS, value: seconds, set: setSeconds, unit: " s" },
        ].map((g) => (
          <div key={g.title}>
            <h2 className="-rotate-1 font-hand text-[23px] font-semibold leading-none text-co">{g.title}</h2>
            <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label={g.title}>
              {g.list.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={g.value === n}
                  onClick={() => g.set(n)}
                  className={`tap press min-h-[52px] rounded-2xl border-2 text-[18px] font-bold tabular-nums ${
                    g.value === n ? "border-ink bg-co text-white" : "border-line bg-paper hover:border-ink/40"
                  }`}
                >
                  {n}
                  {g.unit}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      {err && (
        <p className="text-bad" role="alert">
          {err}
        </p>
      )}
      <button
        type="button"
        className="btn btn-primary cta-sheen press min-h-[56px] w-full gap-2 text-[18px]"
        disabled={!packId || busy}
        onClick={() => void open()}
      >
        {busy ? "Opening…" : packId ? "Open the game" : "Choose a pack first"}
        {!busy && packId && <Icon name="arrow" size={20} />}
      </button>
      <p className="text-center text-[14px] text-mute">
        Are you a student?{" "}
        <Link href="/play" className="font-semibold text-co underline-offset-4 hover:underline">
          Join a game here
        </Link>
      </p>
    </div>
  );
}
