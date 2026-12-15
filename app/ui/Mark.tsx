/** MIMO's mark: the same drawing as the app icon. */
export function Mark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <rect width="512" height="512" rx="116" fill="#2b44d6" />
      <path
        d="M140 352V238a58 58 0 0 1 116 0v114M256 238a58 58 0 0 1 116 0v114"
        fill="none"
        stroke="#fff"
        strokeWidth="56"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle className="mark-dot" cx="386" cy="136" r="34" fill="#e9ff5e" />
    </svg>
  );
}
