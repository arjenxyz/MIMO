"use client";

import Link from "next/link";
import { NEWS } from "@/lib/news";

/**
 * A news strip that moves to the left, like the line under a TV headline.
 * On phones it sits just above the bottom menu; on wider screens it sticks to the bottom of the page.
 * It stops while a finger or the mouse is on it, and stays still when motion is reduced.
 */
export function NewsTicker({ aboveMenu }: { aboveMenu: boolean }) {
  const row = (copy: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={copy || undefined}>
      {NEWS.map((n, i) => (
        <li key={i} className="flex items-center">
          {n.href ? (
            <Link href={n.href} tabIndex={copy ? -1 : undefined} className="whitespace-nowrap px-1 py-2 hover:text-co hover:underline">
              {n.text}
            </Link>
          ) : (
            <span className="whitespace-nowrap px-1 py-2">{n.text}</span>
          )}
          <span className="mx-3 h-1.5 w-1.5 shrink-0 rounded-full bg-co/60" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
  return (
    <section
      aria-label="MIMO news"
      className={`news fixed inset-x-0 z-10 flex h-11 items-center border-t border-line bg-paper/95 text-[14px] backdrop-blur md:sticky md:bottom-4 md:mt-2 md:overflow-hidden md:rounded-2xl md:border md:shadow-sm ${
        aboveMenu ? "bottom-[calc(59px+env(safe-area-inset-bottom))]" : "bottom-0 pb-[env(safe-area-inset-bottom)]"
      }`}
    >
      <span className="z-[1] ml-3 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-co px-2.5 py-1 text-[12px] font-semibold text-paper">
        <span className="news-dot h-1.5 w-1.5 rounded-full bg-paper" aria-hidden="true" />
        News
      </span>
      <div className="news-mask relative min-w-0 flex-1 overflow-x-auto">
        <div className="news-track flex w-max pl-3">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </section>
  );
}
