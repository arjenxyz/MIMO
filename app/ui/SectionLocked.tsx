"use client";

import Link from "next/link";
import { Icon } from "./Icon";
import { POND_H2, PondPage } from "./pond/PondPage";
import { BUOY } from "@/lib/pondSpots";
import { LOCK_LABEL, LOCK_TEXT, SECTIONS, type SectionKey, type SectionLock } from "@/lib/locks";

/** What a learner sees in a menu section a developer has locked. */
export function SectionLocked({ lock, home, section }: { lock: SectionLock; home: boolean; section?: SectionKey | null }) {
  const name = SECTIONS.find((s) => s.key === section)?.label;
  return (
    <PondPage title={LOCK_LABEL[lock.reason]} note={LOCK_TEXT[lock.reason]} spot={BUOY} max={680}>
      <div lang="en" className="flex flex-col gap-5">
        {name && <h2 className={POND_H2}>{name} is closed</h2>}
        {lock.note && <p className="rounded-2xl bg-warnbg px-5 py-4 text-[16px] leading-relaxed text-warn">{lock.note}</p>}
        <p className="text-[17px] text-mute">Your words and progress are safe.</p>
        <div className="flex flex-wrap gap-3">
          {!home && (
            <Link href="/" className="btn btn-primary press min-h-[54px] px-7">
              Back to Today
            </Link>
          )}
          <Link href="/rehber" className="btn btn-ghost press min-h-[54px]">
            How MIMO works
          </Link>
        </div>
      </div>
    </PondPage>
  );
}

/** A thin line a developer sees on a section that learners can't open. */
export function SectionLockedNote({ lock }: { lock: SectionLock }) {
  return (
    <p lang="en" className="fixed bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-warnbg px-4 py-2 text-[13px] text-warn shadow-[0_8px_24px_-10px_rgb(13_36_130/0.5)]">
      <Icon name="lock" size={16} />
      Locked for learners: {LOCK_LABEL[lock.reason]}
    </p>
  );
}
