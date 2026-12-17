import type { ReactNode } from "react";

const TONES = {
  plain: "border-line bg-soft/60 text-ink",
  warn: "border-warn/25 bg-warnbg text-ink",
  bad: "border-bad/25 bg-badbg text-ink",
  ok: "border-ok/25 bg-okbg text-ink",
} as const;

const TITLE_TONES = {
  plain: "text-mute",
  warn: "text-warn",
  bad: "text-bad",
  ok: "text-ok",
} as const;

/** A short aside: a tip, a warning or a status, with an optional title above the text. */
export function Note({
  title,
  tone = "plain",
  role,
  className = "",
  children,
}: {
  title?: string;
  tone?: keyof typeof TONES;
  role?: "status" | "alert";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role={role} className={`rounded-xl border px-4 py-3 ${TONES[tone]} ${className}`}>
      {title && <p className={`text-[13px] font-semibold ${TITLE_TONES[tone]}`}>{title}</p>}
      <div className={`${title ? "mt-0.5" : ""} text-[15px] leading-relaxed`}>{children}</div>
    </div>
  );
}
