"use client";

import { useLayoutEffect, type CSSProperties } from "react";
import { setDockPicture, setDockTheme, useDockPicture, useDockTheme } from "@/lib/dockThemePref";
import { DOCK_THEMES, themeVars, type DockTheme } from "@/lib/dockThemes";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";
import { DockHill } from "./DockHill";

/** Puts the chosen colours on the whole page, windows too, while The Dock is open. The rest of MIMO keeps its own. */
export function ThemeOnPage() {
  const { id } = useDockTheme();
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (id === "pond") delete root.dataset.dock;
    else root.dataset.dock = id;
    return () => {
      delete root.dataset.dock;
    };
  }, [id]);
  return null;
}

/** The Dock in small, in the colours of one theme. */
function Sample({ theme, on }: { theme: DockTheme; on: boolean }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={() => setDockTheme(theme.id)}
      style={themeVars(theme) as CSSProperties}
      className={`press tap relative overflow-hidden rounded-2xl bg-paper text-left ring-2 ${on ? "ring-co" : "ring-line hover:ring-mute/60"}`}
    >
      <span className="relative block h-[84px] overflow-hidden">
        <DockHill theme={theme} still />
      </span>
      <span className="flex h-[46px]" aria-hidden="true">
        <span className="flex w-[34%] flex-col justify-center gap-1.5 bg-rail px-2">
          <span className="h-1.5 w-4/5 rounded-full bg-mute/50" />
          <span className="h-1.5 w-3/5 rounded-full bg-ink" />
        </span>
        <span className="flex flex-1 items-center gap-2 px-2.5">
          <span className="h-5 w-5 shrink-0 rounded-full bg-hl" />
          <span className="h-1.5 flex-1 rounded-full bg-line" />
          <span className="h-4 w-7 shrink-0 rounded-md bg-co" />
        </span>
      </span>
      <span className="flex items-center gap-2 border-t border-line px-3 py-2">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold leading-tight text-ink">{theme.name}</span>
          <span className="block text-[12.5px] leading-snug text-mute">{theme.note}</span>
        </span>
        {on && (
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-co" style={{ color: "rgb(var(--onco))" }}>
            <Icon name="check" size={15} />
          </span>
        )}
      </span>
    </button>
  );
}

export function ThemePicker() {
  const now = useDockTheme();
  const picture = useDockPicture();
  return (
    <>
      <div role="radiogroup" aria-label="Themes" className="grid grid-cols-2 gap-3 p-0.5">
        {DOCK_THEMES.map((t) => (
          <Sample key={t.id} theme={t} on={t.id === now.id} />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold">Picture at the top</p>
        <div role="radiogroup" aria-label="Picture at the top" className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1">
          {([["hill", "Hill"], ["dock", "Pier"]] as const).map(([id, name]) => (
            <button key={id} type="button" role="radio" aria-checked={picture === id} onClick={() => setDockPicture(id)} className={`tap min-h-[38px] rounded-lg px-4 text-[14.5px] font-semibold ${picture === id ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute"}`}>
              {name}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

export function ThemesModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} labelledBy="dock-themes" width={440}>
      <ModalHead id="dock-themes" title="Themes" onClose={onClose} note="Choose the colours of The Dock. Only you see them." />
      <ThemePicker />
    </Modal>
  );
}
