"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { useSectionLocks } from "@/lib/store/sectionLocks";
import { TourGate, type TourStep } from "./Tour";

/** The phone menu, the first time it opens after the home tour. Simple English, A1–A2. */
export function MenuTour() {
  const { user } = useLearner();
  const locks = useSectionLocks();
  const steps = useMemo<TourStep[]>(
    () => [
      {
        id: "account",
        targets: ["menu-account"],
        kicker: "this is you",
        title: "Your account",
        text: "Open your account page here.",
      },
      {
        id: "today",
        targets: ["menu-today"],
        kicker: "the menu",
        title: "Today",
        text: "Go back to the home page and today’s session.",
      },
      {
        id: "packs",
        targets: ["menu-packs"],
        kicker: "your words",
        title: "Packs",
        text: "See all the packs. Add a new pack here.",
      },
      {
        id: "practice",
        targets: ["menu-practice"],
        kicker: locks.practice ? "coming soon" : "more practice",
        title: "Practice",
        text: locks.practice ? "Listening, reading and games. It is not open yet." : "Listening, reading and games with your words.",
      },
      {
        id: "progress",
        targets: ["menu-progress"],
        kicker: "how am I doing?",
        title: "Progress",
        text: "See how many words you know.",
      },
      {
        id: "taboo",
        targets: ["menu-taboo"],
        kicker: "play",
        title: "Taboo",
        text: "A word game for teams in class.",
      },
      {
        id: "settings",
        targets: ["menu-settings"],
        kicker: "your settings",
        title: "Settings",
        text: "Change how many new words you learn every day.",
      },
      {
        id: "report",
        targets: ["menu-report"],
        kicker: "write to us",
        title: "Report or idea",
        text: "Is something wrong? Do you have an idea? Tell the developer here.",
      },
      {
        id: "close",
        targets: ["menu-close"],
        kicker: "all done",
        title: "Close the menu",
        text: user ? "Tap here to close the menu." : "Tap here to close the menu. Open a page to learn more about it.",
      },
    ],
    [user, locks.practice],
  );
  return <TourGate id="menu" steps={steps} after={["home"]} inMenu />;
}

/** A short tour for each main page, the first time it opens after the home tour. */
const PAGES: Record<string, () => TourStep[]> = {
  "/packs": () => [
    {
      id: "mine",
      targets: ["pk-summary"],
      kicker: "your packs",
      title: "How you are doing",
      text: "See how many words you learned in your packs.",
    },
    {
      id: "levels",
      targets: ["pk-levels"],
      kicker: "choose",
      title: "Levels",
      text: "Choose A1, A2, B1 or B2 here. Each level has its own packs.",
    },
    {
      id: "card",
      targets: ["pk-card"],
      kicker: "a pack",
      title: "One pack",
      text: "About 100 words. Tap it to see the words, and add it to learn them.",
    },
  ],
  "/progress": () => [
    {
      id: "known",
      targets: ["pr-known"],
      kicker: "your number",
      title: "Words you know",
      text: "A word comes here when you remember it on different days.",
    },
    {
      id: "where",
      targets: ["pr-where"],
      kicker: "all your words",
      title: "Where your words are",
      text: "See which words are new, which you are learning and which you know.",
    },
    {
      id: "days",
      targets: ["pr-days"],
      kicker: "every day",
      title: "Last 14 days",
      text: "See how much you studied on each day.",
    },
  ],
  "/taboo": () => [
    {
      id: "new",
      targets: ["tb-new"],
      kicker: "let’s play",
      title: "New game",
      text: "Make teams, choose the words and the time. Then start.",
    },
    {
      id: "how",
      targets: ["tb-how"],
      kicker: "first time?",
      title: "How to play",
      text: "Read the rules here before you play.",
    },
  ],
  "/search": () => [
    {
      id: "input",
      targets: ["dict-input"],
      kicker: "find a word",
      title: "The dictionary",
      text: "Write a word here. You see its meanings and examples.",
    },
  ],
  "/settings": () => [
    {
      id: "study",
      targets: ["#study"],
      kicker: "your day",
      title: "Study",
      text: "Change how many new words and reviews you get every day.",
    },
    {
      id: "sound",
      targets: ["#look"],
      kicker: "listen",
      title: "Sound",
      text: "Turn the sounds on or off.",
    },
    {
      id: "help",
      targets: ["#help"],
      kicker: "need help?",
      title: "Help",
      text: "Read how MIMO works, write to the developer, or see the tours again.",
    },
  ],
  // Learners see one of these, depending on whether Practice is open yet.
  "/practice": () => [
    {
      id: "wait",
      targets: ["pc-try"],
      kicker: "coming soon",
      title: "Practice",
      text: "Practice is not open yet. You can try these while you wait.",
    },
    {
      id: "kinds",
      targets: ["pc-kinds"],
      kicker: "more practice",
      title: "Kinds of practice",
      text: "Listening, reading and verbs. Choose one and start.",
    },
  ],
};

/** Picks the tour for the page that is open, if it has one. */
export function PageTours() {
  const path = usePathname() || "/";
  const { settings } = useLearner();
  const make = PAGES[path];
  const steps = useMemo(() => (make ? make() : []), [make]);
  if (!make || !settings.onboarded) return null;
  const id = path.slice(1);
  return <TourGate key={id} id={`page.${id}`} steps={steps} after={["home"]} />;
}
