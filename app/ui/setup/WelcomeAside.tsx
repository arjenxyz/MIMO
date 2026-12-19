"use client";

import Link from "next/link";
import { Mark } from "../Mark";
import { Icon } from "../Icon";
import { Squiggle } from "../Scribble";

/**
 * The welcome screen stands alone, so it brings its own top line: the logo on the left and,
 * for someone who already has an account, a handwritten note and Sign in on the right.
 */
export function WelcomeTop({ showSignIn, onSignIn }: { showSignIn: boolean; onSignIn: () => void }) {
  return (
    <div className="fixed inset-x-0 top-0 z-20 flex h-16 items-center justify-between bg-paper/85 px-4 backdrop-blur-sm sm:h-[78px] sm:bg-transparent sm:px-8 sm:backdrop-blur-0">
      <Link href="/" className="tap flex items-center gap-2.5 font-serif text-[24px] font-bold tracking-tight sm:text-[28px]">
        <Mark size={28} className="rounded-[8px]" />
        mimo
      </Link>
      {showSignIn && (
        <span className="flex items-center gap-1">
          <span className="mr-1 hidden -rotate-3 items-center gap-1 font-hand text-[18px] leading-none text-mute sm:flex" aria-hidden="true">
            already have an account?
            <svg viewBox="0 0 34 16" className="h-[14px] w-[30px] text-co">
              <path
                d="M2 10c8-6 18-7 28-2M24 3l6 5-7 4"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <button
            type="button"
            onClick={onSignIn}
            className="tap flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 text-[15px] font-semibold text-co"
          >
            <Icon name="user" size={20} />
            <Squiggle delay={500}>Sign in</Squiggle>
          </button>
        </span>
      )}
    </div>
  );
}

const card = "wa-float absolute rounded-[20px] border-2 border-ink shadow-[3px_4px_0_0_rgb(var(--ink)/0.9)]";

/** Word cards and small drawings on both sides of the welcome screen on a big screen. Decoration only. */
export function WelcomeAside() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 hidden select-none xl:block" aria-hidden="true">
      {/* dotted paper, fading toward the middle */}
      <div className="absolute inset-0 [background-image:radial-gradient(rgb(var(--line))_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:linear-gradient(90deg,#000_0%,transparent_32%,transparent_68%,#000_100%)]" />

      {/* left side */}
      <div className="absolute inset-y-0 left-0 w-[min(30vw,420px)]">
        <WordCard className="left-[14%] top-[16%] -rotate-6" en="friend" tr="arkadaş" level="A1" delay={0} />
        <div
          className={`${card} left-[46%] top-[34%] w-[170px] rotate-3 bg-paper px-4 py-3`}
          style={{ animationDuration: "4.2s", animationDelay: "600ms" }}
        >
          <p className="font-hand text-[18px] leading-none text-mute">do you know it?</p>
          <p className="mt-1 font-serif text-[24px] font-bold leading-tight">improve</p>
          <div className="mt-2 flex gap-2">
            <span className="grid h-8 flex-1 place-items-center rounded-lg bg-ok/25 text-[15px] font-bold text-ok">✓</span>
            <span className="grid h-8 flex-1 place-items-center rounded-lg bg-bad/15 text-[15px] font-bold text-bad">✗</span>
          </div>
        </div>
        <WordCard className="left-[10%] top-[56%] rotate-2" en="journey" tr="yolculuk" level="B1" delay={1200} />
        <Plane className="left-[36%] top-[78%] w-[170px]" />
        <Spark className="left-[70%] top-[12%] h-5 w-5 text-co" />
        <Spark className="left-[8%] top-[42%] h-4 w-4 text-hl" />
      </div>

      {/* right side */}
      <div className="absolute inset-y-0 right-0 w-[min(30vw,420px)]">
        <div
          className={`${card} right-[18%] top-[14%] w-[150px] rotate-3 bg-paper px-4 py-3 text-center`}
          style={{ animationDuration: "4.6s", animationDelay: "300ms" }}
        >
          <Ring />
          <p className="mt-1 font-hand text-[18px] leading-none text-mute">words learned</p>
        </div>
        <WordCard className="right-[44%] top-[38%] -rotate-3" en="decide" tr="karar vermek" level="A2" delay={800} />
        <div
          className={`${card} right-[12%] top-[58%] rotate-[-4deg] bg-hl px-4 py-2.5`}
          style={{ animationDuration: "3.8s", animationDelay: "1.6s" }}
        >
          <p className="flex items-center gap-1.5 font-bold">
            <span className="text-co">
              <Icon name="bolt" size={18} />
            </span>
            7 days in a row
          </p>
        </div>
        <div className="absolute right-[30%] top-[76%] flex gap-2">
          {["A1", "A2", "B1", "B2"].map((l, i) => (
            <span
              key={l}
              className={`grid h-11 w-11 place-items-center rounded-xl border-2 border-ink font-serif text-[16px] font-bold ${
                ["bg-ok/30", "bg-hl", "bg-co/20", "bg-bad/20"][i]
              } ${i % 2 ? "rotate-6" : "-rotate-6"}`}
            >
              {l}
            </span>
          ))}
        </div>
        <Spark className="right-[10%] top-[40%] h-5 w-5 text-co" />
        <Spark className="right-[62%] top-[10%] h-4 w-4 text-hl" />
      </div>
    </div>
  );
}

function WordCard({ className, en, tr, level, delay }: { className: string; en: string; tr: string; level: string; delay: number }) {
  return (
    <div className={`${card} w-[180px] bg-paper px-4 py-3 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <span className="absolute -right-2 -top-3 rotate-6 rounded-lg border-2 border-ink bg-hl px-1.5 text-[12px] font-bold">{level}</span>
      <p className="font-serif text-[24px] font-bold leading-tight">{en}</p>
      <p lang="tr" className="mt-0.5 flex items-center gap-1.5 font-hand text-[20px] leading-none text-co">
        <span className="text-mute">→</span> {tr}
      </p>
    </div>
  );
}

function Ring() {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 80 80" className="mx-auto h-[72px] w-[72px]">
      <circle cx="40" cy="40" r={r} fill="none" className="stroke-line" strokeWidth="8" />
      <circle
        cx="40"
        cy="40"
        r={r}
        fill="none"
        className="stroke-co"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${c * 0.62} ${c}`}
        transform="rotate(-90 40 40)"
      />
      <text x="40" y="46" textAnchor="middle" className="fill-ink font-serif" fontSize="18" fontWeight="700">
        62
      </text>
    </svg>
  );
}

function Plane({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 170 60" className={`absolute text-ink ${className}`}>
      <path d="M4 52c30-4 52-20 80-24s48 2 66-12" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />
      <path d="M140 4l26 10-22 14-4-10Zm0 0 4 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

function Spark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`absolute ${className}`}>
      <path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z" fill="currentColor" />
    </svg>
  );
}
