/**
 * The padlock learners see on anything a developer has locked.
 * On arrival the shackle drops shut, the lock settles with a small knock,
 * the keyhole appears and one thin ring spreads out. Still when motion is reduced.
 */
export function LockMark({
  size = 26,
  box = "h-14 w-14 rounded-2xl bg-warnbg",
  delay = 0,
  ring = true,
}: {
  size?: number;
  box?: string;
  delay?: number;
  ring?: boolean;
}) {
  const style = { ["--lock-delay" as string]: `${delay}ms` } as React.CSSProperties;
  return (
    <span className={`lock-mark relative grid shrink-0 place-items-center text-warn ${box}`} style={style} aria-hidden="true">
      {ring && <span className="lock-ring absolute inset-0 rounded-[inherit] border-2 border-warn/50" />}
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className="lock-body overflow-visible">
        <path className="lock-shackle" d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
        <path d="M6 11h12v9H6v-9Z" />
        <path className="lock-keyhole" d="M12 14.6v2.2" />
      </svg>
    </span>
  );
}
