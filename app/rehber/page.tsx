import Link from "next/link";
import { Squiggle } from "@/app/ui/Scribble";
import { PageHero } from "@/app/ui/PageHero";
import { HowArt } from "@/app/ui/art/Art";
const DAY = [
  { t: "Open Today.", d: "Press Start. Your reviews and the day's new words come in one session." },
  { t: "Finish the session.", d: "The daily goal is 50 new words. When you reach it, you can carry on with Keep going. Reviews and quick review have no limit." },
  { t: "If you have time, do a quick review.", d: "A round of 30 questions on the words you find hardest." },
];

const PARTS: { id: string; t: string; d: string[]; href?: string; link?: string }[] = [
  {
    id: "packs",
    t: "Packs",
    d: [
      "The words come from the Oxford 3000 list and are split into parts of about 100 words at the A1, A2, B1 and B2 levels.",
      "Use Look inside to see a pack's words, and add it if you like it. A pack you switch off brings no new words, but its reviews go on.",
    ],
    href: "/packs",
    link: "Go to Packs",
  },
  {
    id: "word-check",
    t: "Checking what you know",
    d: [
      "With every new pack we ask about its words one by one: I know it, Not sure or Don't know. Answer honestly, because your answers decide what we teach.",
      "A word you know isn't taught, only checked. Words you're not sure about are taught first. Words you don't know are taught from the start when their turn comes.",
    ],
  },
  {
    id: "checks",
    t: "Check questions",
    d: [
      "Getting a word right once doesn't mean you know it. A word you said you know is checked with a short meaning question after 10 minutes, 1 day, 3 days and 7 days.",
      "Get all four right and the word becomes Known. Miss one and the word moves to your learning list.",
    ],
  },
  {
    id: "learning",
    t: "Learning and review",
    d: [
      "A new word first comes with an intro card that shows its meaning and example sentences. Then we ask about it in different ways: recognizing the meaning, writing it, completing a sentence and understanding it by ear.",
      "Reviews come just before you would forget a word. Words you know well come up less often, and the ones you find hard come up more.",
    ],
  },
  {
    id: "quick-review",
    t: "Quick review",
    d: [
      "A round of questions on words you've already seen, with no intro cards. The words you find hardest come first, and other words you've seen fill the rest.",
      "At the end of a round you can choose a single pack and how many questions you want (20, 30 or 50). This device remembers your choice.",
    ],
  },
  {
    id: "practice",
    t: "Practice",
    d: [
      "Fill in the missing letters in a reading passage, or type what you hear in a listening sentence. The passages are written with Oxford 3000 words.",
      "While Practice is closed, you can try the example passages.",
    ],
    href: "/practice",
    link: "Go to Practice",
  },
  {
    id: "progress",
    t: "Progress",
    d: [
      "Every word is in one of four states: New, Learning, Due for a check and Known. The Progress page shows how many words are in each state, how many days in a row you've studied and how far along your packs are.",
    ],
    href: "/progress",
    link: "Go to Progress",
  },
  {
    id: "dictionary",
    t: "Dictionary",
    d: ["Look up a word to see its meanings, examples and how it sounds. In the community chat you can also tap an English word to open its card, and add it to My words."],
    href: "/search",
    link: "Go to the dictionary",
  },
  {
    id: "games",
    t: "Taboo and live games",
    d: [
      "Taboo is for teams next to each other: explain the word without saying the forbidden ones.",
      "In a live game one person opens a room and the others join with its code on their own phones. You don't need an account to join, only a nickname.",
    ],
    href: "/taboo",
    link: "Go to Taboo",
  },
  {
    id: "community",
    t: "Community",
    d: [
      "Sign in to read and write. Each channel has its own topic. Messages in general are deleted after 24 hours.",
      "Reply to a message, open a thread under it, react with an emoji or correct a sentence kindly from the message's menu. Press + next to the message box to make a poll.",
      "You can send a member a direct message. The other person must accept it first.",
      "On a computer, Ctrl and K jumps to any channel or person.",
    ],
    href: "/announcements",
    link: "Go to the community",
  },
  {
    id: "watch",
    t: "Watch together",
    d: [
      "In a watch room everyone sees the same YouTube video at the same moment. Open the channel make-a-room and press Create a room. Give it a name and choose: open or locked.",
      "Every member sees your room in the list. Into an open room everyone can come. For a locked room people need the code or an invitation. Press the person icon in your room to see the code and to invite friends. The settings icon changes the name and the lock.",
      "In the room, paste a YouTube link and press Watch together. If you pause, the others go on, and Join the others brings you back. When the room admin leaves, the room closes and everything in it is deleted.",
    ],
    href: "/announcements?c=watch-together",
    link: "Go to the watch rooms",
  },
  {
    id: "safety",
    t: "Staying safe",
    d: [
      "Never share your address, phone number or passwords. If a message is wrong, choose Report in its menu. You can block a person too.",
      "The community rules say what is fine and what isn't. The privacy notice says what MIMO keeps about you.",
    ],
    href: "/rules",
    link: "Read the community rules",
  },
];

const TOC = [{ id: "every-day", t: "Every day" }, ...PARTS.map(({ id, t }) => ({ id, t })), { id: "account", t: "Account" }];

function Heading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="group scroll-mt-20 text-[22px] font-bold leading-snug md:scroll-mt-8">
      <a href={`#${id}`} className="no-underline">
        {children}
        <span aria-hidden="true" className="ml-2 font-normal text-mute opacity-0 transition-opacity group-hover:opacity-100">
          #
        </span>
      </a>
    </h2>
  );
}

const p = "mt-3 text-[16px] leading-7";

export default function GuidePage() {
  return (
    <article className="mx-auto max-w-[640px] rise">
      <PageHero className="border-b border-line pb-6" label="Guide" title={<>How MIMO <Squiggle>works</Squiggle></>} art={<HowArt className="w-full" />}>
        MIMO teaches the Oxford 3000 words with their Turkish meanings. It skips the words you know and brings back the rest at the right intervals, so they stay.
      </PageHero>

      <nav aria-labelledby="contents" className="border-b border-line py-6">
        <h2 id="contents" className="text-[14px] font-semibold text-mute">
          On this page
        </h2>
        <ol className="mt-2 columns-1 gap-8 text-[15px] sm:columns-2">
          {TOC.map((s, i) => (
            <li key={s.id} className="break-inside-avoid">
              <a href={`#${s.id}`} className="tap inline-flex min-h-[44px] items-center gap-2 text-ink hover:text-co">
                <span className="w-5 tabular-nums text-mute">{i + 1}.</span>
                {s.t}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <section className="border-b border-line py-8">
        <Heading id="every-day">Every day</Heading>
        <ol className="mt-3 list-decimal space-y-2 pl-6 text-[16px] leading-7 marker:text-mute">
          {DAY.map((s) => (
            <li key={s.t}>
              <span className="font-semibold">{s.t}</span> {s.d}
            </li>
          ))}
        </ol>
      </section>

      {PARTS.map((s) => (
        <section key={s.id} className="border-b border-line py-8">
          <Heading id={s.id}>{s.t}</Heading>
          {s.d.map((x) => (
            <p key={x} className={p}>
              {x}
            </p>
          ))}
          {s.href && (
            <p className="mt-3">
              <Link href={s.href} className="tap inline-flex min-h-[44px] items-center font-semibold text-co underline decoration-co/30 underline-offset-4 hover:decoration-co">
                {s.link}
              </Link>
            </p>
          )}
        </section>
      ))}

      <section className="py-8">
        <Heading id="account">Account</Heading>
        <p className="mt-3 text-[16px] font-semibold">Do I need an account?</p>
        <p className="mt-1 text-[16px] leading-7">
          No. Your progress is saved on this device. Sign in to have it on your other devices too. You can change how many new words you get a day in{" "}
          <Link href="/settings" className="tap inline-flex min-h-[44px] items-center font-semibold text-co underline decoration-co/30 underline-offset-4 hover:decoration-co">
            Settings
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
