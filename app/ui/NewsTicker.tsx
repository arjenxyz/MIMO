"use client";

import Image from "next/image";
import Link from "next/link";
import { Marker, Squiggle } from "./Scribble";
import { ARJEN, type NewsItem } from "@/lib/news";

// Each icon keeps its own colour: GitHub black (white on dark), LinkedIn blue, the site globe teal.
const TINT: Record<NonNullable<NewsItem["icon"]>, string> = {
  github: "text-ink",
  linkedin: "text-[#0A66C2]",
  globe: "text-[#0d9488] dark:text-[#2dd4bf]",
};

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
  const body = (
    <>
      {n.icon && (
        <span className={`flex ${TINT[n.icon]}`}>
          <Glyph name={n.icon} />
        </span>
      )}
      {n.text}
    </>
  );
  const cls = `inline-flex items-center gap-1.5 whitespace-nowrap px-1 py-2 text-ink/70`;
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

function Sparkle() {
  return (
    <svg width="9" height="9" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true" className="astra-star shrink-0 text-[#c9a227] dark:text-[#e6c766]">
      <path d="M6 0c.4 3.2 2.8 5.6 6 6-3.2.4-5.6 2.8-6 6-.4-3.2-2.8-5.6-6-6 3.2-.4 5.6-2.8 6-6Z" />
    </svg>
  );
}

/**
 * The foot of Settings, top to bottom: Arjen's motto, the word list note, his signature with the version line, and his links moving to the left.
 * The strip stops under a finger or the mouse, and stays still when motion is reduced.
 */
export function NewsTicker({ aboveMenu, build }: { aboveMenu: boolean; build?: string }) {
  // Three links are shorter than a wide screen, so each row holds them four times and the loop has no gap,
  // also when the strip runs the full width of a desktop window.
  const items = [...ARJEN, ...ARJEN, ...ARJEN, ...ARJEN];
  const row = (copy: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={copy || undefined}>
      {items.map((n, i) => (
        <li key={i} className="flex items-center" aria-hidden={(!copy && i >= ARJEN.length) || undefined}>
          <Entry n={n} copy={copy || i >= ARJEN.length} />
          <span className="mx-3 h-1 w-1 shrink-0 rounded-full bg-mute/40" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
  // It sits in the page, not on the screen: it shows only at the very end of the page.
  // On phones the negative margin takes up the bottom space of the page and of Settings, so at the end the block
  // rests right on the tab bar, or on the screen edge where there is none (Settings has none). No box: it lies on the page itself.
  return (
    <div
      className={`-mx-4 flex flex-col items-center pb-3 md:relative md:left-1/2 md:mx-0 md:mb-0 md:w-[100cqw] md:-translate-x-1/2 ${
        aboveMenu ? "-mb-[calc(8rem-59px-env(safe-area-inset-bottom))]" : "-mb-[calc(8rem-env(safe-area-inset-bottom))]"
      }`}
    >
      <p className="mt-6 flex items-center gap-2 font-serif text-[17px] italic tracking-[0.02em] text-ink" lang="la">
        <Sparkle />
        Per aspera ad astra
        <Sparkle />
      </p>
      <div className="mt-4 flex max-w-[340px] flex-col gap-1.5 px-4 text-center text-[12px] leading-relaxed text-mute">
        <p>
          The word list is <Marker className="font-semibold text-ink">The Oxford 3000™</Marker>, published by Oxford University Press.
        </p>
        <p>
          The Turkish meanings, example sentences and exercises were written for <Squiggle className="font-semibold text-ink">MIMO</Squiggle>.
        </p>
        <p>MIMO is not connected with Oxford University Press or any exam body.</p>
      </div>
      <Image
        src="/imza.png"
        alt="Arjen Esen's signature"
        width={1536}
        height={320}
        className="mt-4 h-auto w-full max-w-[260px] object-contain dark:invert"
      />
      <p className="mt-1.5 text-[10px] font-medium lowercase tracking-[0.16em] text-mute">
        mimo{build ? ` · version ${build}` : ""}
      </p>
      <section aria-label="Links from Arjen" className="news mt-3 flex h-9 w-full items-center text-[12.5px]">
        <div className="news-mask relative min-w-0 flex-1 overflow-x-auto">
          <div className="news-track flex w-max pl-3">
            {row(false)}
            {row(true)}
          </div>
        </div>
      </section>
    </div>
  );
}
