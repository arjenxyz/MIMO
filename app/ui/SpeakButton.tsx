"use client";

import { speak } from "@/lib/speak";
import { Icon } from "./Icon";

export function SpeakButton({ text, label = "Sesli dinle", big = false }: { text: string; label?: string; big?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => void speak(text)}
      aria-label={label}
      className={`tap grid shrink-0 place-items-center rounded-full bg-soft text-co hover:bg-line ${big ? "h-16 w-16" : "h-11 w-11"}`}
    >
      <Icon name="sound" size={big ? 30 : 22} />
    </button>
  );
}
