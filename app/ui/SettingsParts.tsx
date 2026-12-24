"use client";

import Link from "next/link";
import { Icon } from "./Icon";
import { POND_H2 } from "./pond/PondPage";

/** Pieces shared by the Settings and Account pages. */

export function ago(iso: string | null) {
  if (!iso) return null;
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function Section({
  title,
  id,
  delay,
  saved,
  children,
}: {
  title: string;
  id: string;
  delay: number;
  saved?: number;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="rise flex scroll-mt-20 flex-col gap-3" style={{ animationDelay: `${delay}ms` }} aria-labelledby={`${id}-h`}>
      <div className="flex min-h-[20px] items-center justify-between">
        <h2 id={`${id}-h`} className={POND_H2}>
          {title}
        </h2>
        <span className="text-[13px] font-medium text-ok" aria-live="polite">
          {saved ? (
            <span key={saved} className="set-saved inline-flex items-center gap-1">
              <Icon name="check" size={14} /> Saved
            </span>
          ) : null}
        </span>
      </div>
      {children}
    </section>
  );
}

export function LinkRow({ href, icon, title, hint }: { href: string; icon: Parameters<typeof Icon>[0]["name"]; title: string; hint?: string }) {
  return (
    <Link href={href} className="tap flex min-h-[60px] items-center gap-3 px-5 py-3 hover:bg-soft/60">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-co">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {hint && <span className="block text-[14px] text-mute">{hint}</span>}
      </span>
      <Icon name="arrow" size={18} className="shrink-0 text-mute" />
    </Link>
  );
}

export function Switch({ on, label, onClick, disabled = false }: { on: boolean; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`tap relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-co" : "bg-line"}`}
    >
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-paper shadow-sm transition-[left] duration-200 ${on ? "left-7" : "left-1"}`} />
    </button>
  );
}
