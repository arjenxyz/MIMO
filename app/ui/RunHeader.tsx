import Link from "next/link";
import { Icon } from "./Icon";

/** The top of a practice run: leave, the run's name, a drawn progress bar and the count. */
export function RunHeader({ index, total, title }: { index: number; total: number; title: string }) {
  return (
    <header className="flex items-center gap-3">
      <Link href="/practice" aria-label="Leave" className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-line bg-paper hover:border-co/50">
        <Icon name="close" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] first-letter:uppercase leading-none text-co">{title}</p>
        <div className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-line bg-paper p-[2px]">
          <div
            className="h-full min-w-[8px] rounded-full bg-co transition-[width] duration-500 ease-out"
            style={{ width: `${total ? (index / total) * 100 : 0}%` }}
          />
        </div>
      </div>
      <span className="shrink-0 rounded-lg border-2 border-transparent bg-hl px-2 py-0.5 text-[13px] font-bold tabular-nums">
        {Math.min(index + 1, total)} / {total}
      </span>
    </header>
  );
}
