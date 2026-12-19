import type { Emblem as EmblemKind } from "@/lib/specialDays";
import { Icon } from "../Icon";

export const FLAG_RED = "#E30A17";

/** Türk bayrağı, in the official proportions. */
export function Flag({ className = "", wave = false, height = 20 }: { className?: string; wave?: boolean; height?: number }) {
  return (
    <svg viewBox="0 0 1200 800" width={height * 1.5} height={height} className={`${wave ? "flag-wave" : ""} ${className}`} role="img" aria-label="Türk bayrağı">
      <rect width="1200" height="800" fill={FLAG_RED} rx="40" />
      <circle cx="425" cy="400" r="200" fill="#fff" />
      <circle cx="475" cy="400" r="160" fill={FLAG_RED} />
      <path fill="#fff" d="M583.334 400l180.901 58.779-111.804-153.885v190.212l111.804-153.885z" />
    </svg>
  );
}

function Sparkle({ className = "", size = 24 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
      <path className="fill-hl stroke-ink" strokeWidth="1.2" d="M12 2q1.6 8.4 10 10-8.4 1.6-10 10-1.6-8.4-10-10 8.4-1.6 10-10Z" />
    </svg>
  );
}

function Carnation({ className = "", size = 24 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
      <path d="M12 13v9M12 18c-2-1-4-1-5 0" fill="none" stroke="#2f7d4f" strokeWidth="1.6" strokeLinecap="round" />
      <path
        fill={FLAG_RED}
        d="M12 3c1 1.5 2.2 1 3.2 2 .9 1-.2 2 .8 3s-.5 2.5-1.5 3-2 2-2.5 2-1.5-1-2.5-2-2.5-2-1.5-3-.1-2 .8-3c1-1 2.2-.5 3.2-2Z"
      />
    </svg>
  );
}

export function Emblem({ kind, size = 26, wave = false }: { kind: EmblemKind; size?: number; wave?: boolean }) {
  if (kind === "flag") return <Flag height={Math.round(size * 0.75)} className="shrink-0" wave={wave} />;
  if (kind === "sparkle") return <Sparkle size={size} className={`shrink-0 ${wave ? "mm-twinkle" : ""}`} />;
  if (kind === "carnation") return <Carnation size={size} className="shrink-0" />;
  return (
    <span className="grid shrink-0 place-items-center text-co" style={{ width: size, height: size }}>
      <Icon name="edit" size={size - 4} />
    </span>
  );
}
