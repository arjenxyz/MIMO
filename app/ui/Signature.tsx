"use client";

import { useRef } from "react";
import { Icon } from "./Icon";
import { Glyph, TINT } from "./NewsTicker";
import { Squiggle } from "./Scribble";

const LINKS = [
  { href: "https://arjenofficial.com", icon: "globe", label: "Website", note: "arjenofficial.com" },
  { href: "https://github.com/arjenxyz", icon: "github", label: "GitHub", note: "arjenxyz" },
  { href: "https://www.linkedin.com/in/arjendev", icon: "linkedin", label: "LinkedIn", note: "arjendev" },
] as const;

/**
 * "coded with ♥ by Arjen" under the welcome screen. Arjen opens a small drawn card
 * with his name and his public pages; nothing leaves MIMO until a link is picked.
 */
export function Signature() {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  return (
    <>
      <p className="font-hand text-[23px] leading-none text-mute">
        coded with{" "}
        <span className="mm-beat text-co" aria-hidden="true">
          ♥
        </span>
        <span className="sr-only">love</span> by{" "}
        <button
          type="button"
          onClick={() => dialog.current?.showModal()}
          aria-haspopup="dialog"
          className="tap -m-1 rounded-lg p-1 font-semibold text-co transition-transform hover:-rotate-3 focus-visible:-rotate-3"
        >
          <Squiggle delay={900}>Arjen</Squiggle>
        </button>
      </p>

      <dialog
        ref={dialog}
        aria-labelledby="arjen-title"
        // A tap on the blurred page around the card closes it.
        onClick={(e) => e.target === e.currentTarget && close()}
        className="arjen m-auto w-[calc(100%-2rem)] max-w-[380px] overflow-visible rounded-[28px] border border-line bg-paper p-0 text-left text-ink shadow-[0_24px_60px_-24px_rgb(0_0_0/0.45)]"
      >
        <div className="relative px-6 pb-6 pt-7">
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="tap absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="close" size={20} />
          </button>

          <div className="flex items-center gap-4">
            <span className="arjen-wave shrink-0" aria-hidden="true">
              <span className="grid h-[64px] w-[64px] -rotate-6 place-items-center rounded-full border-2 border-ink bg-hl font-serif text-[28px] font-bold">
                A
              </span>
            </span>
            <div className="min-w-0">
              <p className="mm-write -rotate-2 font-hand text-[22px] leading-none text-co" style={{ animationDelay: "150ms" }}>
                hi, I&apos;m
              </p>
              <h2 id="arjen-title" className="headword mt-1.5 text-[34px] leading-none">
                <Squiggle delay={450}>Arjen</Squiggle>
              </h2>
            </div>
          </div>

          <p className="mt-5 text-[15.5px] leading-relaxed text-ink/80">I design and code MIMO. You can find more of my work here:</p>

          <ul className="stagger mt-3 flex flex-col gap-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tap press group flex min-h-[56px] items-center gap-3 rounded-2xl border border-line px-3 py-2 transition-colors hover:border-co hover:bg-co/5"
                >
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-soft transition-transform group-hover:-rotate-6 ${TINT[l.icon]}`}
                  >
                    <Glyph name={l.icon} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">{l.label}</span>
                    <span className="block truncate text-[13.5px] leading-tight text-mute">{l.note}</span>
                  </span>
                  <Icon name="arrow" size={18} className="shrink-0 -rotate-45 text-mute transition-transform group-hover:text-co" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>

          <p className="mm-write mt-5 -rotate-1 text-center font-hand text-[20px] leading-none text-mute" style={{ animationDelay: "600ms" }}>
            thanks for learning with MIMO <span className="mm-beat text-co">♥</span>
          </p>
        </div>
      </dialog>
    </>
  );
}
