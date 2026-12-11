export function Loading({ label = "Yükleniyor" }: { label?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center" role="status">
      <span className="text-mute">{label}…</span>
    </div>
  );
}
