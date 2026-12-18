"use client";

import { useEffect, useId, useRef, useState } from "react";
import { KINDS, type FeedbackKind } from "@/lib/feedback";
import { Icon } from "./Icon";

export const KIND_ICON: Record<FeedbackKind, "flag" | "bolt" | "search" | "edit"> = { bug: "flag", idea: "bolt", word: "search", other: "edit" };

/** A drop-down for the kind of report: one button, a list under it, keyboard and outside-tap aware. */
export function KindSelect({ value, onChange, labelId }: { value: FeedbackKind | null; onChange: (k: FeedbackKind) => void; labelId: string }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = KINDS.find((k) => k.id === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    list.current?.focus({ preventScroll: true });
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function show() {
    setActive(
      Math.max(
        0,
        KINDS.findIndex((k) => k.id === value),
      ),
    );
    setOpen(true);
  }
  function pick(i: number) {
    onChange(KINDS[i].id);
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }
  function onListKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") setActive((a) => Math.min(KINDS.length - 1, a + 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(KINDS.length - 1);
    else if (e.key === "Enter" || e.key === " ") pick(active);
    else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      if (e.key === "Escape") button.current?.focus({ preventScroll: true });
      if (e.key === "Tab") return;
    } else return;
    e.preventDefault();
  }

  return (
    <div ref={wrap} className="relative mt-2">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${id}-v`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            show();
          }
        }}
        className={`tap flex w-full items-center gap-3 rounded-2xl border bg-paper p-3 text-left transition-colors ${
          open ? "border-co ring-2 ring-co/20" : current ? "border-co/40 hover:bg-soft" : "border-line hover:bg-soft"
        }`}
      >
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${current ? "bg-co text-white" : "bg-soft text-mute"}`}>
          <Icon name={current ? KIND_ICON[current.id] : "help"} size={19} />
        </span>
        <span id={`${id}-v`} className="min-w-0 flex-1">
          <span className={`block font-semibold leading-snug ${current ? "" : "text-mute"}`}>{current ? current.label : "Choose one"}</span>
          <span className="mt-0.5 block truncate text-[13.5px] leading-snug text-mute">
            {current ? current.hint : "Bug, idea, a wrong word or something else"}
          </span>
        </span>
        <Icon name="chevron" size={18} className={`shrink-0 text-mute transition-transform duration-200 ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>

      {open && (
        <ul
          ref={list}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={`${id}-o${active}`}
          onKeyDown={onListKey}
          className="dd-open absolute inset-x-0 top-full z-30 mt-2 max-h-[min(360px,60vh)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-paper p-1.5 shadow-[0_18px_40px_-12px_rgb(var(--ink)/0.25)] outline-none"
        >
          {KINDS.map((k, i) => {
            const on = value === k.id;
            const hot = active === i;
            return (
              <li
                key={k.id}
                id={`${id}-o${i}`}
                data-i={i}
                role="option"
                aria-selected={on}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(i)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors ${hot ? "bg-soft" : ""}`}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${on ? "bg-co text-white" : "bg-soft text-ink"}`}>
                  <Icon name={KIND_ICON[k.id]} size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block font-semibold leading-snug ${on ? "text-co" : ""}`}>{k.label}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-mute">{k.hint}</span>
                </span>
                {on && <Icon name="check" size={18} className="shrink-0 text-co" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
