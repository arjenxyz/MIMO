import Link from "next/link";
import { Icon } from "@/app/ui/Icon";
import { PageHero } from "@/app/ui/PageHero";
import { Squiggle } from "@/app/ui/Scribble";
import { AboutArt } from "@/app/ui/art/Art";

export const metadata = { title: "About · MIMO" };

const FEATURES: { icon: Parameters<typeof Icon>[0]["name"]; t: string; d: string }[] = [
  { icon: "packs", t: "The Oxford 3000", d: "2,977 words in 30 packs, from A1 to B2, each with its Turkish meanings and two example sentences." },
  { icon: "cards", t: "Four steps for every meaning", d: "You recognize it, recall it, use it in a sentence, then hear it and write it." },
  {
    icon: "refresh",
    t: "Reviews at the right time",
    d: "A word comes back just before you would forget it. Easy words wait longer, hard ones come back sooner.",
  },
  { icon: "bolt", t: "Quick review", d: "A short round on the words you find hardest, with no intro cards." },
  { icon: "practice", t: "Practice", d: "Reading passages and listening sentences written with Oxford 3000 words, plus irregular verbs." },
  { icon: "users", t: "Taboo", d: "A word game for teams: explain the word without saying it." },
  { icon: "search", t: "Dictionary", d: "Look up a word to see its meanings, examples and how it sounds." },
  { icon: "user", t: "No account needed", d: "Your progress stays on this device. Sign in to keep it on your other devices too." },
];

const STACK: { name: string; d: string }[] = [
  { name: "Next.js 14", d: "Pages, routing and the small server routes." },
  { name: "React 18", d: "Every screen and drawing on the site." },
  { name: "TypeScript", d: "The whole codebase, from the review planner to the pages." },
  { name: "Tailwind CSS", d: "The light theme, the type and the spacing." },
  { name: "Supabase", d: "Postgres, sign-in, Edge Functions and live updates." },
  { name: "ts-fsrs", d: "The FSRS planner that decides when each word comes back." },
  { name: "IndexedDB", d: "Keeps your words on this device, with or without an account." },
  { name: "Vercel", d: "Hosts the site." },
];

const LINKS = [
  { href: "https://arjenofficial.com", label: "arjenofficial.com", note: "website" },
  { href: "https://github.com/arjenxyz", label: "github.com/arjenxyz", note: "GitHub" },
  { href: "https://www.linkedin.com/in/arjendev", label: "linkedin.com/in/arjendev", note: "LinkedIn" },
];

function Heading({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-hand text-[19px] font-semibold leading-none text-co">{label}</p>
      <h2 id={id} className="headword mt-1 scroll-mt-20 text-[26px] leading-tight sm:text-[30px] md:scroll-mt-8">
        {children}
      </h2>
    </div>
  );
}

export default function AboutPage() {
  return (
    <article className="mx-auto flex max-w-[720px] flex-col pb-12">
      <PageHero
        className="border-b border-line pb-6"
        label="About"
        title={
          <>
            About <Squiggle>MIMO</Squiggle>
          </>
        }
        art={<AboutArt className="w-full" />}
      >
        MIMO is a vocabulary app for university students. It teaches English words with their Turkish meanings, skips the words you already know and
        brings back the rest at the right time, so they stay.
      </PageHero>

      <section aria-labelledby="what" className="rise border-b border-line py-8" style={{ animationDelay: "150ms" }}>
        <Heading id="what" label="what it does">
          A few words a day, for good
        </Heading>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <li key={f.t} className="card flex gap-3 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-soft text-co">
                <Icon name={f.icon} size={20} />
              </span>
              <span className="min-w-0">
                <span className="block text-[15.5px] font-semibold leading-snug">{f.t}</span>
                <span className="mt-0.5 block text-[14px] leading-relaxed text-mute">{f.d}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[14.5px] text-mute">
          Every page is explained in{" "}
          <Link href="/rehber" className="font-semibold text-co underline decoration-co/30 underline-offset-4 hover:decoration-co">
            How MIMO works
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="built" className="rise border-b border-line py-8" style={{ animationDelay: "200ms" }}>
        <Heading id="built" label="under the hood">
          What it&apos;s built with
        </Heading>
        <ul className="card mt-5 divide-y divide-line overflow-hidden">
          {STACK.map((s) => (
            <li key={s.name} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4">
              <span className="text-[15.5px] font-semibold sm:w-[140px] sm:shrink-0">{s.name}</span>
              <span className="text-[14.5px] leading-relaxed text-mute">{s.d}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[14px] leading-relaxed text-mute">
          The word list is the Oxford 3000 by Oxford University Press. MIMO is not connected with Oxford University Press or approved by it. Only the list itself is used: the meanings and example sentences are written
          for MIMO. Pronunciations come from ipa-dict (MIT License).
        </p>
      </section>

      <section aria-labelledby="who" className="rise border-b border-line py-8" style={{ animationDelay: "250ms" }}>
        <Heading id="who" label="who makes it">
          The developer
        </Heading>
        <div className="card mt-5 p-5">
          <div className="flex items-center gap-4">
            <span
              className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-ink bg-hl font-serif text-[24px] font-bold"
              aria-hidden="true"
            >
              A
            </span>
            <div className="min-w-0">
              <p className="text-[18px] font-bold leading-tight">Arjen</p>
              <p className="text-[14.5px] text-mute">Design and code</p>
            </div>
            <p className="ml-auto hidden -rotate-3 font-hand text-[18px] text-co sm:block">made with care ♥</p>
          </div>
          <p className="mt-4 text-[15.5px] leading-relaxed">MIMO is designed and built by Arjen. More of Arjen&apos;s work is on these pages.</p>
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tap flex min-h-[48px] items-center gap-3 py-2 text-[15px] hover:text-co"
                >
                  <Icon name="link" size={18} className="text-mute" />
                  <span className="font-semibold">{l.label}</span>
                  <span className="ml-auto text-[13.5px] text-mute">{l.note}</span>
                  <Icon name="arrow" size={16} className="text-mute" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="end" className="rise relative py-10 text-center" style={{ animationDelay: "300ms" }}>
        <p className="font-hand text-[20px] text-co">per aspera ad astra ✦</p>
        <h2 id="end" className="headword mt-2 text-[28px] leading-tight sm:text-[34px]">
          Thanks for learning with <Squiggle>MIMO</Squiggle>
        </h2>
        <p className="mx-auto mt-3 max-w-[440px] text-[15.5px] leading-relaxed text-mute">
          Every word you study counts. Come back tomorrow, and the words you met today will be waiting.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-primary">
            Study today
          </Link>
          <Link href="/packs" className="btn btn-ghost">
            See the packs
          </Link>
        </div>
        <p className="mt-6 text-[14px] text-mute">
          Found a bug or have an idea?{" "}
          <Link href="/feedback?from=/about" className="font-medium text-ink underline decoration-co/50 underline-offset-4 hover:decoration-co">
            Tell us here
          </Link>
          . Music and sounds:{" "}
          <Link href="/licenses" className="font-medium text-ink underline decoration-co/50 underline-offset-4 hover:decoration-co">
            licences
          </Link>
          . Your data and rights:{" "}
          <Link href="/privacy" className="font-medium text-ink underline decoration-co/50 underline-offset-4 hover:decoration-co">
            privacy
          </Link>{" "}
          and{" "}
          <Link href="/terms" className="font-medium text-ink underline decoration-co/50 underline-offset-4 hover:decoration-co">
            terms
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
