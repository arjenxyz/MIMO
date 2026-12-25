"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { PixelFriend } from "./pond/PixelFriend";

/**
 * The top of a run of questions: a way out, how far along it is, and the count.
 * Mimo walks along the line with the learner and hops after a right answer.
 */
export function RunHead({
  href,
  leave,
  onLeave,
  share,
  count,
  title,
  happy = false,
}: {
  /** The page the way out leads to; without it `onLeave` does the leaving. */
  href?: string;
  /** What the way out does, for a screen reader: "End session". */
  leave: string;
  onLeave?: () => void;
  /** How much is done, 0 to 1. Without it there is no line. */
  share?: number;
  count?: string;
  title?: ReactNode;
  happy?: boolean;
}) {
  const done = Math.min(1, Math.max(0, share ?? 0));
  const out = "tap grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-line bg-paper hover:border-co/50";
  return (
    <header>
      {title && <p className="mb-1 truncate pl-14 text-[14px] leading-tight text-co first-letter:uppercase">{title}</p>}
      <div className="flex items-center gap-3">
        {href ? (
          <Link href={href} aria-label={leave} onClick={onLeave} className={out}>
            <Icon name="close" />
          </Link>
        ) : (
          <button type="button" aria-label={leave} onClick={onLeave} className={out}>
            <Icon name="close" />
          </button>
        )}
        <div className={`relative min-w-0 flex-1 pt-3 ${share === undefined ? "invisible" : ""}`}>
          <span
            className="pointer-events-none absolute bottom-[11px] z-10 transition-[left] duration-500 ease-out motion-reduce:transition-none"
            style={{ left: `calc((100% - 26px) * ${done})` }}
            aria-hidden="true"
          >
            <PixelFriend who="mimo" scale={2} act={happy ? "hop" : "stand"} />
          </span>
          <div className="h-3.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)}>
            <div className="h-full rounded-full bg-co transition-[width] duration-500 ease-out" style={{ width: `calc((100% - 26px) * ${done} + 13px)` }} />
          </div>
        </div>
        {count && <span className="shrink-0 rounded-lg bg-hl px-2 py-0.5 text-[13px] font-bold tabular-nums">{count}</span>}
      </div>
    </header>
  );
}

/** Calm water at the foot of a run's page, so the white page belongs to the same pond. Decoration only. */
export function RunWater() {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[74px] overflow-hidden md:h-[104px]" aria-hidden="true">
      <Waves />
    </div>
  );
}

function Waves() {
  return (
    <svg className="absolute inset-x-0 bottom-0 h-full w-full" viewBox="0 0 1200 100" preserveAspectRatio="none">
      <path d="M0 26C100 8 200 8 300 22S500 44 600 26 800 6 900 20s200 26 300 8V100H0Z" className="fill-co/[0.07]" />
      <path d="M0 48C100 62 200 64 300 50S500 32 600 46s200 26 300 12 200-22 300-8V100H0Z" className="fill-co/[0.09]" />
    </svg>
  );
}
