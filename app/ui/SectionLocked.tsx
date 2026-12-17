"use client";

import Link from "next/link";
import { Icon } from "./Icon";
import { LOCK_LABEL, LOCK_TEXT, type SectionLock } from "@/lib/locks";

/** What a learner sees in a menu section a developer has locked. */
export function SectionLocked({ lock, home }: { lock: SectionLock; home: boolean }) {
  return (
    <div lang="en" className="rise mx-auto flex min-h-[60dvh] max-w-[420px] flex-col items-center justify-center px-4 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-warnbg text-warn" aria-hidden="true">
        <Icon name="lock" size={26} />
      </span>
      <h1 className="mt-5 font-serif text-[28px] font-bold leading-tight">{LOCK_LABEL[lock.reason]}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-mute">{LOCK_TEXT[lock.reason]}</p>
      {lock.note && <p className="card mt-5 w-full px-4 py-3 text-left text-[14px] leading-relaxed">{lock.note}</p>}
      {!home && (
        <Link href="/" className="btn btn-ghost mt-6">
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
