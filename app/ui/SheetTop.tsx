/**
 * The drawn band at the top of a small window (sign-in and its status), like a page of
 * dotted notebook paper with the picture on it. Decoration only.
 */
export function SheetTop({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative grid place-items-center overflow-hidden border-b border-line bg-soft/40 [background-image:radial-gradient(rgb(var(--line))_1.2px,transparent_1.2px)] [background-size:16px_16px] ${className}`}
    >
      {children}
    </div>
  );
}
