const pen = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The MIMO bot: a little drawn robot, in the same pen as the rest of the site. */
export function BotAvatar() {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-co text-white md:h-10 md:w-10" aria-hidden="true">
      <svg viewBox="0 0 32 32" className="h-[26px] w-[26px] md:h-[28px] md:w-[28px]">
        <path d="M16 4v4" {...pen} strokeWidth={2.2} />
        <circle cx="16" cy="3.6" r="1.8" fill="rgb(var(--hl))" stroke="currentColor" strokeWidth={1.6} />
        <rect x="6" y="9" width="20" height="16" rx="5" {...pen} strokeWidth={2.2} fill="rgb(var(--paper))" />
        <circle cx="12" cy="16" r="2" fill="rgb(var(--ink))" />
        <circle cx="20" cy="16" r="2" fill="rgb(var(--ink))" />
        <path d="M12.5 20.8c2 1.3 5 1.3 7 0" fill="none" stroke="rgb(var(--ink))" strokeWidth={1.8} strokeLinecap="round" />
        <path d="M3.5 15v4M28.5 15v4" {...pen} strokeWidth={2.2} />
      </svg>
    </span>
  );
}
