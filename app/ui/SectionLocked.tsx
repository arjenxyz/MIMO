"use client";

import Link from "next/link";
import { Icon } from "./Icon";
import { Marker } from "./Scribble";
import { ClosedArt } from "./art/Art";
import { LOCK_LABEL, LOCK_TEXT, SECTIONS, type SectionKey, type SectionLock } from "@/lib/locks";

/** What a learner sees in a menu section a developer has locked. */
export function SectionLocked({ lock, home, section }: { lock: SectionLock; home: boolean; section?: SectionKey | null }) {
  const name = SECTIONS.find((s) => s.key === section)?.label;
  return (
    <div lang="en" className="mx-auto flex min-h-[60dvh] max-w-[480px] flex-col items-center justify-center px-2 pb-6 text-center">
      <ClosedArt kind={lock.reason} className="rise w-full max-w-[300px]" />
      {name && (
        <p className="rise label mt-2" style={{ animationDelay: "60ms" }}>{name}</p>
      )}
      <h1 className="rise headword mt-1 text-[32px] leading-tight sm:text-[40px]" style={{ animationDelay: "120ms" }}>
        <Marker delay={500}>{LOCK_LABEL[lock.reason]}</Marker>
      </h1>
      <p className="rise mt-3 max-w-[360px] text-[16px] leading-relaxed text-mute" style={{ animationDelay: "200ms" }}>
        {LOCK_TEXT[lock.reason]}
      </p>
      {lock.note && (
        <div
          className="lock-note card relative mt-5 w-full overflow-hidden py-3 pl-5 pr-4 text-left text-[15px] leading-relaxed"
          style={{ ["--lock-delay" as string]: "320ms" } as React.CSSProperties}
        >
          <span className="lock-note-bar absolute inset-y-0 left-0 w-1 bg-warn" aria-hidden="true" />
          <span className="label mb-0.5 block">A note from us</span>
          {lock.note}
        </div>
      )}
      <p className="rise mt-5 inline-flex items-center gap-2 text-[14px] text-mute" style={{ animationDelay: "420ms" }}>
        <span className="lock-wait h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
        Your words and progress are safe.
      </p>
      <div className="rise mt-6 flex w-full max-w-[360px] flex-col gap-2" style={{ animationDelay: "500ms" }}>
        {!home && (
          <Link href="/" className="btn btn-primary w-full">
            Back to Today
          </Link>
        )}
        <Link href="/rehber" className="btn btn-ghost w-full">
          How MIMO works
        </Link>
      </div>
    </div>
  );
}

/** A thin line a developer sees on a section that learners can't open. */
export function SectionLockedNote({ lock }: { lock: SectionLock }) {
  return (
    <p lang="en" className="mb-4 flex items-center gap-2 rounded-xl border border-warn/40 bg-warnbg px-3 py-2 text-[13px] text-warn">
      <Icon name="lock" size={16} />
      Locked for learners: {LOCK_LABEL[lock.reason]}
    </p>
  );
}
