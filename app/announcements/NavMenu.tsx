"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "../ui/Icon";

export type NavItem = { label: string; icon: IconName; run: () => void; danger?: boolean; line?: boolean };
export type NavMenuAt = { x: number; y: number; title: string; items: NavItem[] };

/** The menu of a channel or a category, where you pressed: right click, a long press, or its ⋯ button. */
export function NavMenu({ at, onClose }: { at: NavMenuAt; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setPlace({ left: Math.max(8, Math.min(at.x, window.innerWidth - el.offsetWidth - 8)), top: Math.max(8, Math.min(at.y, window.innerHeight - el.offsetHeight - 8)) });
  }, [at]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      const all = [...(box.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
      const i = all.indexOf(document.activeElement as HTMLElement);
      if (e.key === "Escape" || e.key === "Tab") onClose();
      else if (e.key === "ArrowDown") all[(i + 1) % all.length]?.focus();
      else if (e.key === "ArrowUp") all[(i - 1 + all.length) % all.length]?.focus();
      else return;
      // The drawer behind the menu stays open.
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", onClose);
      before?.focus?.({ preventScroll: true });
    };
  }, [onClose]);
  return createPortal(
    <div
      className="fixed inset-0 z-[65]"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={box}
        role="menu"
        aria-label={at.title}
        onClick={(e) => e.stopPropagation()}
        style={place ?? { visibility: "hidden", left: 0, top: 0 }}
        className="absolute max-h-[calc(100dvh-16px)] w-[232px] overflow-y-auto rounded-2xl bg-paper p-1.5 shadow-[0_18px_44px_-10px_rgb(22_50_156/0.45)] ring-1 ring-ink/[0.08]"
      >
        <p className="truncate px-3 pb-1 pt-1.5 text-[13.5px] font-semibold text-mute">{at.title}</p>
        {at.items.map((x) => (
          <div key={x.label} className={x.line ? "mt-1 border-t border-line pt-1" : undefined}>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onClose();
                x.run();
              }}
              className={`tap flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-[15px] font-medium outline-none hover:bg-soft focus-visible:bg-soft md:min-h-[38px] ${x.danger ? "text-bad" : ""}`}
            >
              <Icon name={x.icon} size={17} className="shrink-0" />
              {x.label}
            </button>
          </div>
        ))}
      </div>
    </div>,
    document.body,
  );
}
