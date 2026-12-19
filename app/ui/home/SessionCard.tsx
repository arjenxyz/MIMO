import Link from "next/link";
import { CountUp } from "../CountUp";
import { Icon } from "../Icon";

function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

const SHELL = "rounded-2xl border border-line bg-paper p-5 md:p-7";
const GO = "press btn btn-primary mt-6 w-full gap-2 font-medium";

/** Today's session: how much is waiting and the way in, or the day's end. Thin lines, nothing heavy. */
export function SessionCard({
  total,
  reviewsLeft,
  newLeft,
  doneToday,
  newDoneToday,
  limitReached,
  going,
  onKeepGoing,
}: {
  total: number;
  reviewsLeft: number;
  newLeft: number;
  doneToday: number;
  newDoneToday: number;
  limitReached: boolean;
  going: boolean;
  onKeepGoing: () => void;
}) {
  if (total > 0) {
    const share = doneToday > 0 ? Math.round((doneToday / (doneToday + total)) * 100) : 0;
    return (
      <section data-tour="session" className={SHELL} aria-label="Today’s session">
        <p className="text-[14px] text-mute">Today’s session</p>
        <p className="mt-2 flex items-baseline gap-2.5">
          <span className="font-serif text-[56px] font-normal leading-none tabular-nums text-ink md:text-[64px]">
            <CountUp value={total} />
          </span>
          <span className="text-[16px] text-mute">{total === 1 ? "question" : "questions"}</span>
        </p>
        <p className="mt-3 text-[15px] text-mute">
          {count(reviewsLeft, "review")} <span aria-hidden="true">·</span> {count(newLeft, "new word")}
        </p>

        {doneToday > 0 && (
          <div className="mt-4">
            <div className="h-1 overflow-hidden rounded-full bg-soft" aria-hidden="true">
              <div className="h-full rounded-full bg-co transition-[width] duration-700" style={{ width: `${share}%` }} />
            </div>
            <p className="mt-1.5 text-[13px] text-mute">{count(doneToday, "question")} done today</p>
          </div>
        )}

        <Link href="/study" className={GO}>
          {doneToday > 0 ? "Continue" : "Start"} <Icon name="arrow" size={18} />
        </Link>
      </section>
    );
  }

  return (
    <section data-tour="session" className={SHELL} aria-label="Today’s session">
      <p className="text-[14px] text-mute">Today’s session</p>
      <p className="mt-2 flex items-center gap-2.5 font-serif text-[28px] font-normal leading-tight text-ink md:text-[32px]">
        <Icon name="check" size={24} className="shrink-0 text-ok" />
        {limitReached ? "You reached today’s goal." : "That’s all for today."}
      </p>
      <p className="mt-2 text-[15px] text-mute">
        {limitReached
          ? `${newDoneToday > 0 ? `You learned ${count(newDoneToday, "new word")} today. ` : ""}New ones come tomorrow.`
          : doneToday > 0
            ? `You answered ${count(doneToday, "question")} today. See you tomorrow!`
            : "Nothing is waiting now. Come back tomorrow."}
      </p>
      {limitReached && (
        <button type="button" disabled={going} onClick={onKeepGoing} className="press btn btn-ghost mt-6 w-full gap-2 font-medium">
          Keep going <Icon name="arrow" size={18} />
        </button>
      )}
    </section>
  );
}

/** The smaller ways in under the session, as one quiet list with hairlines between. */
export function HomeCards({ quickHref, roundSize, showQuick, showCheck = false }: { quickHref: string; roundSize: number; showQuick: boolean; showCheck?: boolean }) {
  const rows = [
    showQuick && { href: quickHref, tour: "quick", icon: "bolt" as const, title: "Quick review", note: `${roundSize} of your hardest words` },
    showCheck && { href: "/check", tour: undefined, icon: "check" as const, title: "Monthly check", note: "30 words, about 5 minutes" },
    { href: "/taboo", tour: undefined, icon: "cards" as const, title: "Taboo", note: "a word game for teams" },
  ].filter(Boolean) as { href: string; tour?: string; icon: "bolt" | "check" | "cards"; title: string; note: string }[];

  return (
    <nav aria-label="More to do" className="divide-y divide-line rounded-2xl border border-line bg-paper">
      {rows.map((r) => (
        <Link key={r.title} href={r.href} data-tour={r.tour} className="tap group flex min-h-[60px] items-center gap-3.5 px-4 py-3 hover:bg-soft/60 md:px-5">
          <Icon name={r.icon} size={19} className="shrink-0 text-mute group-hover:text-co" />
          <span className="min-w-0 flex-1 leading-snug">
            <span className="text-ink">{r.title}</span>
            <span className="ml-2 text-[14px] text-mute">{r.note}</span>
          </span>
          <Icon name="chevron" size={16} className="shrink-0 text-mute" />
        </Link>
      ))}
    </nav>
  );
}
