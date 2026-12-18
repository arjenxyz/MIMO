/**
 * The top of a main page: a small label, a big title, a line under it and a
 * hand-drawn picture on the right. On phones the picture sits beside the title
 * and the line runs the full width under both, so the page starts soon.
 */
export function PageHero({
  label,
  title,
  children,
  art,
  className = "",
}: {
  label?: React.ReactNode;
  title: React.ReactNode;
  children?: React.ReactNode;
  art: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:gap-x-8 ${className}`}>
      <div className="min-w-0 self-end">
        {label && <p className="rise label" style={{ animationDelay: "0ms" }}>{label}</p>}
        <h1 className="rise headword mt-1 text-[34px] leading-[1.05] sm:text-[48px]" style={{ animationDelay: "60ms" }}>
          {title}
        </h1>
      </div>
      <div className="rise w-[140px] sm:row-span-2 sm:w-[280px]" style={{ animationDelay: "90ms" }}>
        {art}
      </div>
      {children && (
        <div
          className="rise col-span-2 max-w-[480px] self-start text-[15px] leading-relaxed text-mute sm:col-span-1 sm:text-[17px]"
          style={{ animationDelay: "120ms" }}
        >
          {children}
        </div>
      )}
    </header>
  );
}
