"use client";

import { useRef } from "react";
import { Icon } from "./Icon";
import { PondScene } from "./pond/PondScene";

/**
 * "coded with ♥ by Arjen" under the welcome screen. Arjen opens a small drawn card
 * with a short note to the learner.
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
        className="arjen m-auto w-[calc(100%-2rem)] max-w-[380px] overflow-y-auto overflow-x-hidden rounded-[28px] bg-paper p-0 text-left text-ink shadow-[0_24px_60px_-24px_rgb(0_0_0/0.45)]"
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

          <div className="mt-5 flex flex-col gap-3 text-[16px] leading-relaxed text-ink/85">
            <p>I make MIMO, and I&apos;m happy you are here.</p>
            <p>A new language takes time. You will forget words and you will make mistakes. That&apos;s okay. It means you are learning.</p>
            <p>So go slowly, come back tomorrow, and be kind to yourself. Every small step counts.</p>
          </div>

          <p className="mt-5 text-[16px] font-semibold leading-snug">
            Thank you for learning with MIMO{" "}
            <span className="mm-beat text-co" aria-hidden="true">
              ♥
            </span>
          </p>
          </div>
        </div>
      </dialog>
    </>
  );
}
