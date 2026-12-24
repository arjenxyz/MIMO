"use client";

import { useEffect, useRef, useState } from "react";
import { fromBox, putEmoji } from "@/lib/emoteNames";
import { Icon } from "../ui/Icon";
import { EmojiPicker } from "./EmojiPicker";

/** Puts an emoji where the caret is in a small message box (EmoteBox). */
export function useEmojiInto(text: string, setText: (t: string) => void, max: number) {
  const box = useRef<HTMLTextAreaElement>(null);
  const put = (e: string) => {
    const el = box.current;
    const next = putEmoji(text, el?.selectionStart ?? text.length, el?.selectionEnd ?? text.length, e);
    if (fromBox(next.text).length > max) return;
    setText(next.text);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(next.caret, next.caret);
    });
  };
  return { box, put };
}

/** The smile button and its picker, for the small message boxes. Its parent must be `relative`. */
export function EmojiButton({ onPick }: { onPick: (e: string) => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !(e.target as HTMLElement).closest?.("[data-emoji]") && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, true);
    };
  }, [open]);
  return (
    <>
      {open && (
        <div data-emoji role="dialog" aria-label="Emoji picker" className="absolute bottom-full right-0 z-10 mb-2 w-full max-w-[360px] rounded-xl bg-paper p-3 shadow-[0_4px_24px_rgb(var(--ink)/0.18)]">
          <EmojiPicker
            onPick={(e) => {
              setOpen(false);
              onPick(e);
            }}
          />
        </div>
      )}
      <button
        type="button"
        data-emoji
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Emoji"
        title="Emoji"
        className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-ink/[0.06] ${open ? "text-co" : "text-mute"}`}
      >
        <Icon name="smile" size={21} />
      </button>
    </>
  );
}
