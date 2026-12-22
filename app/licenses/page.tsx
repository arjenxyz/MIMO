import Link from "next/link";
import { Squiggle } from "@/app/ui/Scribble";

export const metadata = { title: "Licences · MIMO" };

type Item = { file: string; original: string; use: string };

const HELLAND: Item[] = [
  { file: "Lobby music", original: "Fate", use: "Waiting for players in the live game" },
  { file: "Question music", original: "Wild Waters", use: "While a live game question is open" },
  { file: "Winners music", original: "Daybreak", use: "The live game podium" },
];

const KENNEY: Item[] = [
  { file: "Tick", original: "tick_004", use: "The last seconds of a question" },
  { file: "Time up", original: "bong_001", use: "Time is up, the answer shows" },
  { file: "New question", original: "maximize_006", use: "A new question opens" },
  { file: "Join", original: "pluck_002", use: "A player joins" },
  { file: "Leaderboard", original: "glass_002", use: "The leaderboard shows" },
  { file: "Tap", original: "select_002", use: "A player taps an answer" },
  { file: "Right", original: "confirmation_002", use: "A right answer" },
  { file: "Wrong", original: "error_006", use: "A wrong answer or too late" },
];

const LOFI = ["Dust on the Morning Keys", "Window Seat Daydream", "Soft Gold Sky", "Stacks of Quiet Books"];

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="font-medium text-co underline decoration-co/40 underline-offset-4 hover:decoration-co">
      {children}
    </a>
  );
}

function Block({ tag, title, children }: { tag: string; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[24px] border-2 border-ink bg-paper p-5 shadow-[4px_5px_0_rgb(var(--ink))]">
      <p className="font-hand text-[19px] leading-none text-co">{tag}</p>
      <h2 className="headword mt-1.5 text-[24px] leading-tight">{title}</h2>
      <div className="mt-3 grid gap-2 text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

function Table({ rows }: { rows: Item[] }) {
  return (
    <ul className="mt-1 divide-y divide-line rounded-2xl bg-soft px-3.5 text-[14px]">
      {rows.map((r) => (
        <li key={r.original} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
          <span>
            <span className="font-semibold">{r.file}</span> <span className="text-mute">· “{r.original}”</span>
          </span>
          <span className="text-mute">{r.use}</span>
        </li>
      ))}
    </ul>
  );
}

export default function LicensesPage() {
  return (
    <article className="mx-auto w-full max-w-[760px] pb-12 pt-2">
      <p className="font-hand text-[21px] text-co">thank you to these artists</p>
      <h1 className="headword mt-1 text-[36px] leading-tight sm:text-[44px]">
        <Squiggle>Licences</Squiggle>
      </h1>
      <p className="mt-4 max-w-[560px] text-[15.5px] leading-relaxed text-mute">
        MIMO uses free music and sounds made by other people. Here is who made them, where they come from and the licence for each one.
      </p>

      <div className="mt-7 grid gap-5">
        <Block tag="music · live game" title="Music by Tanner Helland">
          <p>
            Three songs by <A href="https://tannerhelland.com/music.html">Tanner Helland</A>, from his{" "}
            <A href="https://github.com/tannerhelland/free-music">free-music</A> collection.
          </p>
          <p>
            Licence: <A href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0 International (CC BY 4.0)</A>.
          </p>
          <p>
            <span className="font-semibold">Changes:</span> we made the files smaller (MP3), made them the same loudness and added a short fade at the start and the end.
            The music itself is not changed.
          </p>
          <Table rows={HELLAND} />
        </Block>

        <Block tag="sounds · live game" title="Sounds by Kenney">
          <p>
            From the <A href="https://kenney.nl/assets/interface-sounds">Interface Sounds</A> pack by <A href="https://kenney.nl">Kenney</A>, taken from{" "}
            <A href="https://github.com/Calinou/kenney-interface-sounds">this copy</A> that keeps Kenney’s own licence file.
          </p>
          <p>
            Licence: <A href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0 (public domain)</A>. Credit is not needed, but we say thank you anyway.
          </p>
          <p>
            <span className="font-semibold">Changes:</span> made smaller (MP3), same loudness, short fades.
          </p>
          <Table rows={KENNEY} />
        </Block>

        <Block tag="music · detective case" title="Music and sounds made for MIMO">
          <p>
            The music of the detective case (the story, the thinking time and the solved case) and its stamp and typewriter sounds were made for MIMO.
            They are written as a small program that makes every note from maths, with no recordings or samples from anyone else.
          </p>
          <p>Nothing to credit: they belong to MIMO.</p>
        </Block>

        <Block tag="music · lofi-lounge" title="Lofi music from Open Lo-Fi">
          <p>
            The lofi room plays the lofi station of <A href="https://cc0.tymh.app">CC0 Radio</A>. Its tracks come from{" "}
            <A href="https://github.com/btahir/open-lofi">Open Lo-Fi</A>, a free collection of lo-fi tracks. Its maker says they made the tracks with the AI
            music tool Suno and gave them to the public domain.
          </p>
          <p>
            Licence: <A href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0 (public domain)</A>. Credit is not needed.
          </p>
          <p>
            When the radio can’t be reached, MIMO plays four Open Lo-Fi tracks of its own: {LOFI.join(", ")}. We took them from{" "}
            <A href="https://github.com/MdShahnawazSheikh/thaxas-lofi">this copy</A>, which made them smaller (96 kbps MP3). Nothing else is changed.
          </p>
        </Block>
      </div>

      <p className="mt-8 text-[14px] text-mute">
        Made something here and want a change?{" "}
        <Link href="/feedback?from=/licenses" className="font-medium text-ink underline decoration-co/50 underline-offset-4 hover:decoration-co">
          Tell us
        </Link>
        .
      </p>
    </article>
  );
}
