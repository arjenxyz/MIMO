"use client";

import { useRef } from "react";
import { Icon } from "./Icon";
import { Glyph, TINT } from "./NewsTicker";
import { PondScene } from "./pond/PondScene";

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
      <p className="text-[16px] leading-none text-white/85">
        Coded with{" "}
        <span className="mm-beat text-[#ff8a70]" aria-hidden="true">
          ♥
        </span>
        <span className="sr-only">love</span> by{" "}
        <button
          type="button"
          onClick={() => dialog.current?.showModal()}
          aria-haspopup="dialog"
          className="tap -m-1 rounded-lg p-1 font-semibold text-hl"
        >
          Arjen
        </button>
      </p>

      <dialog
        ref={dialog}
        aria-labelledby="arjen-title"
        // A tap on the blurred page around the card closes it.
        onClick={(e) => e.target === e.currentTarget && close()}
        className="arjen m-auto w-[calc(100%-2rem)] max-w-[380px] overflow-hidden rounded-[28px] bg-paper p-0 text-left text-ink shadow-[0_24px_60px_-24px_rgb(0_0_0/0.45)]"
      >
        <div className="relative">
          <PondScene h={130} act="hop" friends />
          <div className="px-6 pb-6 pt-3">
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="tap absolute right-3 top-3 grid h-11 w-11 place-items-center z-10 rounded-full bg-white/20 text-white hover:bg-white/30"
          >
            <Icon name="close" size={20} />
          </button>

          <div className="flex items-center gap-4">
            <span className="arjen-wave shrink-0" aria-hidden="true">
              <span className="grid h-[64px] w-[64px] place-items-center rounded-full border-2 border-transparent bg-hl font-serif text-[28px] font-bold">
                A
              </span>
            </span>
            <div className="min-w-0">
              <p className="text-[18px] first-letter:uppercase leading-none text-co" style={{ animationDelay: "150ms" }}>
                Hi, I&apos;m
              </p>
              <h2 id="arjen-title" className="headword mt-1.5 text-[34px] leading-none">
                Arjen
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
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-soft transition-transform ${TINT[l.icon]}`}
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

          <p className="mt-5 text-center text-[16px] first-letter:uppercase leading-none text-mute" style={{ animationDelay: "600ms" }}>
            Thanks for learning with MIMO <span className="mm-beat text-co">♥</span>
          </p>
          </div>
        </div>
      </dialog>
    </>
  );
}
