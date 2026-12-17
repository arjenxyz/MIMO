"use client";

import Link from "next/link";
import { ARJEN, NEWS, type NewsItem } from "@/lib/news";

function Glyph({ name }: { name: NonNullable<NewsItem["icon"]> }) {
  if (name === "github")
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
      </svg>
    );
  if (name === "linkedin")
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
      </svg>
    );
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
    </svg>
  );
}

function Entry({ n, copy }: { n: NewsItem; copy: boolean }) {
  const mine = Boolean(n.icon);
  const body = (
    <>
      {n.icon && <Glyph name={n.icon} />}
      {n.text}
    </>
  );
  const cls = `inline-flex items-center gap-1.5 whitespace-nowrap px-1 py-2 ${mine ? "font-semibold text-co" : ""}`;
  if (!n.href) return <span className={cls}>{body}</span>;
  if (n.external)
    return (
      <a href={n.href} target="_blank" rel="noopener noreferrer" tabIndex={copy ? -1 : undefined} className={`${cls} hover:underline`}>
        {body}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  return (
    <Link href={n.href} tabIndex={copy ? -1 : undefined} className={`${cls} hover:text-co hover:underline`}>
      {body}
    </Link>
  );
}

/**
 * A strip that moves to the left, like the line under a TV headline: MIMO news, then Arjen's own pages.
 * "bar" is the phone version that sits on the tab bar; "card" is the wider-screen version at the foot of Settings.
 * It stops under a finger or the mouse, and stays still when motion is reduced.
 */
export function NewsTicker({ variant }: { variant: "bar" | "card" }) {
  const items = [...NEWS, ...ARJEN];
  const row = (copy: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={copy || undefined}>
      {items.map((n, i) => (
        <li key={i} className="flex items-center">
          <Entry n={n} copy={copy} />
          <span className="mx-3 h-1.5 w-1.5 shrink-0 rounded-full bg-co/60" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
  return (
    <section
      aria-label="News and links"
      className={`news flex h-11 items-center bg-paper/95 text-[14px] backdrop-blur ${
        variant === "bar" ? "border-t border-line" : "sticky bottom-4 z-10 mt-2 hidden overflow-hidden rounded-2xl border border-line shadow-sm md:flex"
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
