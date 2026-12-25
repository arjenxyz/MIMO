import { titled } from "@/lib/metadata";
import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/app/ui/Icon";
import { Art } from "@/app/ui/pond/bits";
import { Friends, PixelFace, PixelFriend } from "@/app/ui/pond/PixelFriend";
import { PondPage } from "@/app/ui/pond/PondPage";
import { PondCard } from "@/app/ui/pond/PondScene";
import { CLOUD, drawBalloon, drawRidge, drawWave, type Balloon } from "@/lib/pond";
import { BOOK, CARDS, LENS, LIGHTHOUSE, SCREEN, SPOT_BOX } from "@/lib/pondSpots";

export const metadata = titled("About");

const H2 = "text-balance font-show text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[38px]";
const LEAD = "mt-2.5 max-w-[56ch] text-[17px] leading-relaxed text-mute";
const LINK = "font-semibold text-ink underline decoration-co/40 decoration-2 underline-offset-4 hover:decoration-co";

/** The four kinds of question, each with a small picture of the real one. */
const STEPS: { t: string; d: string; box: string; show: ReactNode }[] = [
  {
    t: "Know it",
    d: "You see the word and choose its Turkish meaning.",
    box: "bg-[#dfe9ff]",
    show: (
      <>
        <b className="font-show text-[30px] leading-none tracking-[-0.03em]">borrow</b>
        <span className="mt-3.5 flex flex-wrap gap-2">
          <span className="rounded-xl bg-white px-3 py-1.5">satmak</span>
          <span className="flex items-center gap-1.5 rounded-xl bg-co px-3 py-1.5 font-semibold text-white">
            ödünç almak <Icon name="check" size={16} />
          </span>
        </span>
      </>
    ),
  },
  {
    t: "Remember it",
    d: "You see the meaning and write the word.",
    box: "bg-hl",
    show: (
      <>
        <b className="font-show text-[24px] leading-none tracking-[-0.02em]">ödünç almak</b>
        <span className="mt-4 flex items-center rounded-xl bg-white px-3.5 py-2.5 text-[18px] font-semibold">
          borr<i className="ml-0.5 h-5 w-0.5 bg-co" />
        </span>
      </>
    ),
  },
  {
    t: "Use it",
    d: "You put the word in a sentence.",
    box: "bg-[#ffdcd2]",
    show: (
      <span className="font-show text-[23px] font-bold leading-[1.45] tracking-[-0.02em]">
        Can I <span className="rounded-lg bg-white px-2 py-0.5 text-co">borrow</span> your pen?
      </span>
    ),
  },
  {
    t: "Hear it",
    d: "You listen to the word and write what you hear.",
    box: "bg-[#e3defb]",
    show: (
      <span className="flex items-center gap-3.5">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-co text-white">
          <Icon name="sound" size={26} />
        </span>
        <span className="flex items-center gap-1">
          {[14, 26, 38, 22, 32, 44, 28, 16, 30, 20, 12].map((h, i) => (
            <i key={i} className="w-1.5 rounded-full bg-co/70" style={{ height: h }} />
          ))}
        </span>
      </span>
    ),
  },
];

/** An example of the days between reviews; the balloon is higher each time. */
const REVIEWS: { when: string; colour: Balloon["colour"]; up: number }[] = [
  { when: "Today", colour: "coral", up: 0 },
  { when: "3 days", colour: "white", up: 34 },
  { when: "10 days", colour: "pink", up: 72 },
  { when: "1 month", colour: "lime", up: 112 },
];

/** The Oxford 3000 packs that are live. */
const LEVELS = [
  { level: "A1", words: 898, packs: 9, colour: "bg-[#ff8a70]" },
  { level: "A2", words: 792, packs: 8, colour: "bg-[#ffc2b3]" },
  { level: "B1", words: 690, packs: 7, colour: "bg-[#a9b7ff]" },
  { level: "B2", words: 597, packs: 6, colour: "bg-hl" },
];

const PLACES: { href: string; t: string; d: string; art?: string }[] = [
  { href: "/practice", t: "Practice", d: "Read short texts, listen, and learn irregular verbs.", art: BOOK },
  { href: "/taboo", t: "Taboo", d: "Explain a word to your team. Some words are not allowed!", art: CARDS },
  { href: "/live", t: "Live game", d: "Open a room, share the code and play together.", art: SCREEN },
  { href: "/search", t: "Dictionary", d: "Find a word. Read it, hear it and see it in a sentence.", art: LENS },
  { href: "/announcements", t: "The Dock", d: "Meet other learners, chat in English and read the news." },
];

const STACK: [string, string][] = [
  ["Next.js, React and TypeScript", "for every page and drawing"],
  ["Tailwind CSS", "for colours, letters and space"],
  ["ts-fsrs", "to choose the day a word comes back"],
  ["IndexedDB", "to keep your words on your device"],
  ["Supabase", "for accounts, chat and live games"],
  ["Vercel", "to put the site on the internet"],
];

const LINKS = [
  { href: "https://arjenofficial.com", label: "Website" },
  { href: "https://github.com/arjenxyz", label: "GitHub" },
  { href: "https://www.linkedin.com/in/arjendev", label: "LinkedIn" },
];

export default function AboutPage() {
  return (
    <PondPage title="About MIMO" note="A small place to learn English words, with Turkish meanings." spot={LIGHTHOUSE} max={960}>
      <section aria-labelledby="steps" className="pt-1">
        <h2 id="steps" className={H2}>One word, four steps</h2>
        <p className={LEAD}>Seeing a word once is not enough. In MIMO you meet a word in four ways, from easy to hard.</p>
        <ol className="mt-6 grid gap-3.5 sm:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.t} className={`flex flex-col rounded-[26px] p-5 text-[#15171e] sm:p-6 ${s.box}`}>
              <div className="flex min-h-[92px] sm:min-h-[112px] flex-col items-start justify-center text-[16px]" aria-hidden="true">
                {s.show}
              </div>
              <h3 className="mt-4 font-show text-[21px] font-bold leading-tight tracking-[-0.02em]">
                {i + 1}. {s.t}
              </h3>
              <p className="mt-1 text-[16px] leading-snug">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="back" className="relative mt-14 overflow-hidden rounded-[30px] bg-gradient-to-b from-[#1d55dc] via-[#4f86f5] to-[#a9cbff] text-white sm:mt-20">
        <div className="px-6 pt-7 sm:px-9 sm:pt-9">
          <h2 id="back" className={H2}>Words come back in time</h2>
          <p className="mt-2.5 max-w-[50ch] text-[17px] leading-relaxed">
            A word is like a balloon: it slowly loses air. MIMO brings it back just before you forget it. Each time you remember, it flies higher and you wait longer.
          </p>
        </div>
        <ol className="relative z-10 mx-auto grid max-w-[820px] grid-cols-4 items-end gap-1 px-2 pb-24 pt-10 sm:px-8">
          {REVIEWS.map((r, i) => (
            <li key={r.when} className="flex whitespace-nowrap flex-col items-center" style={{ marginBottom: r.up }}>
              <span className="pond-bob" style={{ animationDelay: `-${i * 1.3}s`, ["--bob" as string]: "5px" }} aria-hidden="true">
                <svg viewBox="-64 -64 128 176" className="h-[88px] w-16 sm:h-[132px] sm:w-24" dangerouslySetInnerHTML={{ __html: drawBalloon(r.colour) }} />
              </span>
              <span className="mt-2 rounded-lg bg-white px-2 py-1 text-center text-[14px] font-semibold leading-tight text-[#15171e] sm:px-3 sm:text-[16px]">{r.when}</span>
            </li>
          ))}
        </ol>
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <Art art={CLOUD} box={[-60, -46, 120, 66]} s={0.9} className="absolute bottom-[120px] left-[3%] fill-white/40 max-lg:hidden" />
          <Art art={`<path d="${drawRidge(1300, 60, 16, 9, 1, 300)}" fill="#6c97f3"/>`} box={[0, 0, 1300, 60]} className="absolute bottom-7 left-0" />
          <Art art={`<path d="${drawWave(1300, 56, 7)}" fill="#2f66e6"/>`} box={[0, 0, 1300, 56]} className="absolute -bottom-0.5 left-0" />
        </div>
        <p className="absolute inset-x-0 bottom-3.5 z-10 whitespace-nowrap text-center text-[14px] sm:text-[15px]">An example. Your days can be different.</p>
      </section>

      <section aria-labelledby="words" className="mt-14 grid gap-x-12 gap-y-6 sm:mt-20 md:grid-cols-[1fr_1.15fr] md:items-center">
        <div>
          <h2 id="words" className={H2}>
            <span className="block text-[68px] leading-none tracking-[-0.05em] text-co sm:text-[88px]">2,977</span> words to learn
          </h2>
          <p className={LEAD}>They come from the Oxford 3000, a list of the most useful English words. They are in 30 packs, so you always have a small next step.</p>
          <Link href="/packs" className="btn btn-hl press mt-5">
            See the packs <Icon name="arrow" size={18} />
          </Link>
        </div>
        <ul className="flex flex-col gap-2.5">
          {LEVELS.map((l) => (
            <li key={l.level} className="flex items-center gap-3.5">
              <span className={`flex h-[62px] items-center rounded-r-[22px] rounded-l-lg px-4 font-show text-[25px] font-extrabold tracking-[-0.03em] text-[#15171e] ${l.colour}`} style={{ width: `${(l.words / 898) * 58}%` }}>
                {l.level}
              </span>
              <span className="text-[16px] leading-tight">
                <b className="block whitespace-nowrap font-show text-[18px]">{l.words} words</b>
                <span className="text-mute">{l.packs} packs</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="places" className="mt-14 sm:mt-20">
        <h2 id="places" className={H2}>More places on the pond</h2>
        <ul className="mt-6 grid gap-3.5 sm:grid-cols-6">
          {PLACES.map((p, i) => (
            <li key={p.href} className={i < 2 ? "sm:col-span-3" : "sm:col-span-2"}>
              <Link href={p.href} className="press group flex h-full overflow-hidden rounded-[26px] bg-soft max-sm:items-stretch sm:flex-col">
                <span className="relative block w-[116px] shrink-0 overflow-hidden bg-gradient-to-b from-[#7aa9ff] to-[#cfe1ff] sm:h-[150px] sm:w-full" aria-hidden="true">
                  <span className="absolute inset-x-0 bottom-0 h-[34%] bg-[#2f66e6]" />
                  <span className="absolute inset-x-0 bottom-[15%] flex justify-center transition-transform duration-300 group-hover:-translate-y-1">
                    {p.art ? <svg viewBox={SPOT_BOX.join(" ")} className="h-[92px] w-[94px] sm:h-[122px] sm:w-[125px]" dangerouslySetInnerHTML={{ __html: p.art }} /> : <><Friends scale={3} className="max-lg:hidden" /><PixelFriend who="frog" scale={3.4} className="lg:hidden" /></>}
                  </span>
                </span>
                <span className="block min-w-0 flex-1 px-4 py-4 sm:px-5 sm:pb-5">
                  <span className="flex items-center justify-between gap-2 font-show text-[20px] font-bold leading-tight tracking-[-0.02em]">
                    {p.t} <Icon name="arrow" size={18} className="shrink-0 text-co" />
                  </span>
                  <span className="mt-1 block text-[16px] leading-snug text-mute">{p.d}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-[16px] leading-relaxed text-mute">
          You don&apos;t need an account to study: your words stay on your device. Sign in to see them on your other devices too. For more help, read{" "}
          <Link href="/rehber" className={LINK}>
            How MIMO works
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="who" className="mt-14 rounded-[30px] bg-[#16329c] p-6 text-white sm:mt-20 sm:p-9">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
          <span className="grid h-[104px] w-[104px] shrink-0 place-items-center rounded-[28px] bg-hl sm:h-[132px] sm:w-[132px]" aria-hidden="true">
            <PixelFace who="mimo" className="h-[76px] sm:h-[98px]" />
          </span>
          <div className="min-w-0">
            <h2 id="who" className={H2}>Made by Arjen</h2>
            <p className="mt-2 max-w-[46ch] text-[17px] leading-relaxed text-white/90">Arjen designs and builds MIMO. You can see more of Arjen&apos;s work here:</p>
            <ul className="mt-4 flex flex-wrap gap-2.5">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noopener noreferrer" className="press inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-white/15 px-4 text-[16px] font-semibold hover:bg-white/25">
                    {l.label} <Icon name="arrow" size={16} className="-rotate-45" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="built" className="mt-14 grid gap-x-12 gap-y-9 sm:mt-20 md:grid-cols-[1.15fr_1fr]">
        <div>
          <h2 id="built" className="font-show text-[24px] font-bold leading-tight tracking-[-0.02em]">The tools behind MIMO</h2>
          <dl className="mt-4 flex flex-col gap-3">
            {STACK.map(([name, d]) => (
              <div key={name} className="text-[16px] leading-snug">
                <dt className="inline font-semibold">{name}</dt> <dd className="inline text-mute">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="font-show text-[24px] font-bold leading-tight tracking-[-0.02em]">Where the words come from</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-mute">
            The word list is the Oxford 3000 by Oxford University Press. MIMO is not connected with Oxford University Press or approved by it. Only the list itself is used: the meanings and example sentences are written for MIMO. Pronunciations
            come from ipa-dict (MIT License).
          </p>
        </div>
      </section>

      <section aria-labelledby="end" className="mt-14 sm:mt-20">
        <PondCard h={210} friends act="hop" />
        <div className="mt-6 text-center">
          <h2 id="end" className={H2}>Thank you for learning with us</h2>
          <p className="mx-auto mt-2.5 max-w-[44ch] text-[17px] leading-relaxed text-mute">Learn a few words today and come back tomorrow. Mimo will be here.</p>
          <Link href="/" className="btn btn-primary press mt-5">
            Start today&apos;s words
          </Link>
          <p className="mt-8 text-[16px] text-mute">
            Did you find a mistake, or do you have an idea?{" "}
            <Link href="/feedback?from=/about" className={LINK}>
              Tell us
            </Link>
          </p>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-6 text-[16px]">
            {[
              ["/privacy", "Privacy"],
              ["/terms", "Terms"],
              ["/licenses", "Music and sound licences"],
            ].map(([href, t]) => (
              <li key={href}>
                <Link href={href} className={`inline-flex min-h-[44px] items-center ${LINK}`}>
                  {t}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </PondPage>
  );
}
