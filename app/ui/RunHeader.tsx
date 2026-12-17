import Link from "next/link";
import { Icon } from "./Icon";

export function RunHeader({ index, total, title }: { index: number; total: number; title: string }) {
  return (
    <header className="flex items-center gap-3">
      <Link href="/practice" aria-label="Leave" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
        <Icon name="close" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-mute">{title}</p>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-soft">
          <div className="h-full rounded-full bg-co" style={{ width: `${total ? (index / total) * 100 : 0}%` }} />
        </div>
      </div>
      <span className="w-12 text-right text-[14px] tabular-nums text-mute">{Math.min(index + 1, total)}/{total}</span>
    </header>
  );
}
