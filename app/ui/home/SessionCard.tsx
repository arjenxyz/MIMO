import Link from "next/link";
import { CountUp } from "../CountUp";
import { Icon } from "../Icon";
import { DrawnTick } from "../setup/SetupBits";
import { CardsSpot, QuickSpot } from "../art/Art";

function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** A few pen marks in the corner of the session card. Decoration only. */
function Doodles({ line = true }: { line?: boolean }) {
  return (
    <svg viewBox="0 0 120 90" className="pointer-events-none absolute -right-2 -top-1 h-[90px] w-[120px] text-white/30" aria-hidden="true">
      {line && (
        <path
          d="M18 64c10-22 32-30 52-22s30 26 46 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="4 7"
        />
      )}
      <path
        className="mm-twinkle fill-hl"
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
        d="M92 12q2 10 12 12-10 2-12 12-2-10-12-12 10-2 12-12Z"
      />
      <circle cx="58" cy="20" r="3.5" className="fill-white/60" />
    </svg>
  );
}

const SHELL =
  "relative overflow-hidden rounded-[26px] border-2 border-ink bg-co p-5 text-white shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)] dark:text-paper md:p-7";

/** Today's session: how much is waiting and the way in, or the day's end. */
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
  if (total > 0)
    return (
      <section data-tour="session" className={SHELL}>
        <Doodles />
        <p className="mm-write relative -rotate-2 font-hand text-[23px] leading-none text-hl">today’s session</p>
        <div className="relative mt-2 flex items-end gap-3">
          <span className="font-serif text-[72px] font-bold leading-[0.9] tabular-nums md:text-[84px]">
            <CountUp value={total} />
          </span>
          <span className="pb-1.5 text-[15px] leading-snug opacity-90">
            {total === 1 ? "question" : "questions"}
            <br />
            waiting for you
          </span>
        </div>

        <div className="relative mt-4 grid grid-cols-2 gap-2.5">
          {[
            { n: reviewsLeft, label: reviewsLeft === 1 ? "review" : "reviews", icon: "refresh" as const, tilt: "-rotate-6" },
            { n: newLeft, label: newLeft === 1 ? "new word" : "new words", icon: "plus" as const, tilt: "rotate-6" },
          ].map((t) => (
            <div key={t.icon} className="flex items-center gap-2.5 rounded-2xl border border-white/25 bg-white/10 px-3 py-2.5">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 border-ink bg-hl text-ink ${t.tilt}`}>
                <Icon name={t.icon} size={18} />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block font-serif text-[22px] font-bold tabular-nums">{t.n}</span>
                <span className="block truncate text-[13px] opacity-90">{t.label}</span>
              </span>
            </div>
          ))}
        </div>

        {doneToday > 0 && (
          <p className="relative mt-3 font-hand text-[19px] leading-tight opacity-90">
            you already answered {count(doneToday, "question")} today. nice!
          </p>
        )}

        <Link href="/study" className="press btn btn-hl sheen relative mt-5 w-full gap-2 border-2 border-ink text-[17px]">
          Start <Icon name="arrow" size={20} />
        </Link>
      </section>
    );

  return (
    <section data-tour="session" className={SHELL}>
      <Doodles line={false} />
      <div className="relative flex items-center gap-4">
        <DrawnTick className="mm-pop h-16 w-16 shrink-0" />
        <div className="min-w-0">
          <p className="-rotate-2 font-hand text-[21px] leading-none text-hl">today’s session</p>
          <p className="mt-1.5 font-serif text-[28px] font-bold leading-tight md:text-[32px]">
            {limitReached ? "You reached today’s goal." : "That’s all for today."}
          </p>
        </div>
      </div>
      <p className="relative mt-3 text-[15px] opacity-90">
        {limitReached
          ? `${newDoneToday > 0 ? `You learned ${count(newDoneToday, "new word")} today. ` : ""}New ones come tomorrow.`
          : doneToday > 0
            ? `You answered ${count(doneToday, "question")} today. See you tomorrow!`
            : "Nothing is waiting now. Come back tomorrow."}
      </p>
      {limitReached ? (
        <button type="button" disabled={going} onClick={onKeepGoing} className="press btn btn-hl relative mt-5 w-full gap-2 border-2 border-ink">
          Keep going <Icon name="arrow" size={20} />
        </button>
      ) : (
        <Link href="/practice" className="press btn btn-hl relative mt-5 w-full gap-2 border-2 border-ink">
          Practice <Icon name="arrow" size={20} />
        </Link>
      )}
    </section>
  );
}

/** The two smaller ways in under the session: a quick review and Taboo. */
export function HomeCards({ quickHref, roundSize, showQuick, showCheck = false }: { quickHref: string; roundSize: number; showQuick: boolean; showCheck?: boolean }) {
  const cards = [
    showCheck && {
      href: "/check",
      tour: undefined,
      title: "Monthly check",
      note: "30 words, about 5 minutes",
      art: <QuickSpot className="h-12 w-12" />,
      tile: "bg-okbg rotate-2",
    },
    showQuick && {
      href: quickHref,
      tour: "quick",
      title: "Quick review",
      note: `${roundSize} of your hardest words`,
      art: <QuickSpot className="h-12 w-12" />,
      tile: "bg-hl/50 -rotate-3",
    },
    {
      href: "/taboo",
      tour: undefined,
      title: "Taboo",
      note: "a word game for teams",
      art: <CardsSpot className="h-12 w-12" />,
      tile: "bg-soft rotate-3",
    },
  ].filter(Boolean) as { href: string; tour?: string; title: string; note: string; art: React.ReactNode; tile: string }[];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.map((c) => (
        <Link
          key={c.title}
          href={c.href}
          data-tour={c.tour}
          className="press tap group flex min-h-[84px] items-center gap-3.5 rounded-[22px] border-2 border-line bg-paper p-3 pr-4 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-ink/40"
        >
          <span
            className={`grid h-[60px] w-[66px] shrink-0 place-items-center rounded-xl border-2 border-ink transition-transform duration-300 group-hover:rotate-0 ${c.tile}`}
          >
            {c.art}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold leading-snug">{c.title}</span>
            <span className="mt-0.5 block font-hand text-[18px] leading-tight text-mute">{c.note}</span>
          </span>
          <Icon name="arrow" size={18} className="shrink-0 text-mute transition-transform group-hover:translate-x-0.5 group-hover:text-co" />
        </Link>
      ))}
    </div>
  );
}
