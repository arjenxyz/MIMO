"use client";

import Link from "next/link";
import { Icon } from "./Icon";
import { LockMark } from "./LockMark";
import { LOCK_LABEL, LOCK_TEXT, type SectionLock } from "@/lib/locks";

/** What a learner sees in a menu section a developer has locked. */
export function SectionLocked({ lock, home }: { lock: SectionLock; home: boolean }) {
  return (
    <div lang="en" className="mx-auto flex min-h-[60dvh] max-w-[420px] flex-col items-center justify-center px-4 text-center">
      <LockMark size={28} box="h-16 w-16 rounded-[20px] bg-warnbg" />
      <h1 className="rise mt-6 font-serif text-[28px] font-bold leading-tight" style={{ animationDelay: "120ms" }}>
        {LOCK_LABEL[lock.reason]}
      </h1>
      <p className="rise mt-2 text-[15px] leading-relaxed text-mute" style={{ animationDelay: "200ms" }}>
        {LOCK_TEXT[lock.reason]}
      </p>
      {lock.note && (
        <div
          className="lock-note card relative mt-5 w-full overflow-hidden py-3 pl-5 pr-4 text-left text-[14px] leading-relaxed"
          style={{ ["--lock-delay" as string]: "320ms" } as React.CSSProperties}
        >
          <span className="lock-note-bar absolute inset-y-0 left-0 w-1 bg-warn" aria-hidden="true" />
          {lock.note}
        </div>
      )}
      <p className="rise mt-5 inline-flex items-center gap-2 text-[13px] text-mute" style={{ animationDelay: "420ms" }}>
        <span className="lock-wait h-1.5 w-1.5 rounded-full bg-warn" aria-hidden="true" />
        Your words and progress are safe.
      </p>
      {!home && (
        <Link href="/" className="rise btn btn-ghost mt-6" style={{ animationDelay: "500ms" }}>
          Back to Today
        </Link>
      )}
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
