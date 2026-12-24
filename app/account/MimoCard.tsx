"use client";

import { useState } from "react";
import type { User } from "@supabase/supabase-js";
import { RANK_ART } from "@/lib/badgeArt";
import { WORD_STAR } from "@/lib/pond";
import { rankOf, type Journey } from "@/lib/journey";
import { Avatar } from "../ui/Avatar";
import { Icon } from "../ui/Icon";
import { Art, Wave } from "../ui/pond/bits";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { isDark, useSky } from "../ui/pond/useSky";
import { useTheme } from "../ui/pond/useTheme";
import { cardPicture } from "./picture";

const BUTTON = "press tap inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 font-show text-[16px] font-bold disabled:opacity-60";

/** Across and down in %, size. */
const STARS: [number, number, number][] = [
  [8, 34, 0.7],
  [24, 8, 0.45],
  [70, 14, 0.6],
  [86, 38, 0.95],
  [58, -2, 0.4],
];

/** The learner's own card: name, leaf and three numbers, on the pond. It can be kept as a picture. */
export function MimoCard({ user, name, journey }: { user: User | null; name: string | null; journey: Journey }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const hat = useTheme()?.hat;
  const sky = useSky() ?? "day";
  const rank = rankOf(journey.words);
  const stats: [number, string][] = [
    [journey.words, journey.words === 1 ? "word" : "words"],
    [journey.streak, journey.streak === 1 ? "day in a row" : "days in a row"],
    [journey.badges.filter((b) => b.won).length, "badges"],
  ];

  async function save(share: boolean) {
    setBusy(true);
    setNote(null);
    try {
      const png = await cardPicture({ name: name ?? "My card", rank: rank.name, rankIndex: rank.index, stats: stats.map(([n, l]) => [n.toLocaleString("en"), l]), badges: journey.badges, hat });
      const file = new File([png], "my-mimo-card.png", { type: "image/png" });
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const url = URL.createObjectURL(png);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        setNote("Saved. Look in your downloads.");
      }
    } catch (e) {
      // Closing the phone's share window is not a problem.
      if (!(e instanceof DOMException && e.name === "AbortError")) setNote("The picture did not work. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const phone = typeof navigator !== "undefined" && typeof navigator.canShare === "function" && window.matchMedia("(pointer: coarse)").matches;

  return (
    <section aria-label="My Mimo card" className="rise relative isolate flex flex-col overflow-hidden rounded-[30px] bg-[#16329c] text-white">
      <div className="relative z-10 flex items-start gap-3.5 p-5 pb-0 md:p-6 md:pb-0">
        {user && <Avatar user={user} size={58} className="!ring-[3px] !ring-white" />}
        <div className="min-w-0 flex-1">
          <h2 className="truncate pb-1 font-show text-[32px] font-extrabold leading-none tracking-[-0.03em] md:text-[38px]">{name ?? "My card"}</h2>
          <p className="mt-0.5 text-[16px] text-[#d5e0ff]">
            Your place: <b className="font-bold text-hl">{rank.name}</b>
          </p>
        </div>
      </div>

      <div className="relative min-h-[196px] flex-1" aria-hidden="true">
        {STARS.map(([x, y, s]) => (
          <span key={x} className="absolute" style={{ left: `${x}%`, top: `${y}%` }}>
            <Art art={WORD_STAR} box={[-17, -17, 34, 34]} s={s} />
          </span>
        ))}
        <div className="absolute inset-x-0 bottom-0 h-[78px] overflow-hidden">
          <Wave w={900} h={78} fill="#2f66e6" tall={6} />
        </div>
        <div className="absolute bottom-[8px] left-1/2 -translate-x-1/2">
          <Art art={RANK_ART[rank.index]} box={[-66, -62, 132, 88]} s={1.4} />
        </div>
        <div className="absolute bottom-[37px] left-1/2 -translate-x-1/2">
          <PixelFriend who="mimo" scale={6} act={isDark(sky) ? "sleep" : "stand"} />
        </div>
      </div>

      <div className="relative z-10 flex flex-col bg-[#2f66e6] px-5 pb-5 md:px-6 md:pb-6">
        <dl className="grid grid-cols-3 gap-2">
          {stats.map(([n, l]) => (
            <div key={l} className="flex flex-col-reverse">
              <dt className="text-[14px] leading-tight">{l}</dt>
              <dd className="font-show text-[34px] font-extrabold leading-none tracking-[-0.03em] text-hl">{n.toLocaleString("en")}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4">
          <div className="h-2.5 overflow-hidden rounded-full bg-[#16329c]">
            <div className="h-full rounded-full bg-hl" style={{ width: `${Math.max(3, Math.round(rank.share * 100))}%` }} />
          </div>
          <p className="mt-1.5 text-[14px]">{rank.next ? `${(rank.next.from - journey.words).toLocaleString("en")} more ${rank.next.from - journey.words === 1 ? "word" : "words"} to ${rank.next.name}.` : "You are at the top. What a lake!"}</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} onClick={() => void save(false)} className={`${BUTTON} bg-hl text-[#15171e]`}>
            <Icon name="download" size={18} /> {busy ? "Drawing…" : "Save as a picture"}
          </button>
          {phone && (
            <button type="button" disabled={busy} onClick={() => void save(true)} className={`${BUTTON} bg-white/15 text-white`}>
              <Icon name="send" size={18} /> Send
            </button>
          )}
          <span className="text-[14px]" role="status">
            {note}
          </span>
        </div>
      </div>
    </section>
  );
}
