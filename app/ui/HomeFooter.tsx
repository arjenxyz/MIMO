"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { PenLine } from "./HandNotes";
import { AboutArt, HowArt } from "./art/Art";

const LINKS = [
  { href: "/rehber", title: "How MIMO works", note: "the idea behind each step", Art: HowArt, tilt: "-rotate-3" },
  { href: "/about", title: "About MIMO", note: "who makes it, and why", Art: AboutArt, tilt: "rotate-3" },
] as const;

/**
 * The end of the home page: the guide and the About page as two drawn cards, with a
 * handwritten heading and motto. The writing starts once the footer scrolls into view.
 */
export function HomeFooter() {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setSeen(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const write = seen ? "mm-write" : "opacity-0";

  return (
    <footer ref={ref} className="mt-8 pb-2">
      <div className="flex flex-col items-center text-center">
        <p className={`${write} -rotate-2 font-hand text-[28px] font-semibold leading-none text-ink`}>a little more about MIMO</p>
        <PenLine className={`${seen ? "" : "opacity-0"} mt-1 w-[190px] -rotate-2`} />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {LINKS.map(({ href, title, note, Art, tilt }, i) => (
          <Link key={href} href={href} className={`press tap card group flex items-center gap-3 p-3 pr-4 hover:border-co`}>
            <span
              className={`grid h-[72px] w-[88px] shrink-0 place-items-center overflow-hidden rounded-xl bg-soft transition-transform duration-300 group-hover:rotate-0 ${tilt}`}
            >
              <Art className="w-[104px] transition-transform duration-300 group-hover:scale-105" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold leading-snug">{title}</span>
              <span
                className={`${write} mt-0.5 block font-hand text-[19px] leading-tight text-mute`}
                style={{ animationDelay: `${250 + i * 200}ms` }}
              >
                {note}
              </span>
            </span>
            <Icon name="arrow" size={18} className="shrink-0 text-mute transition-transform group-hover:translate-x-0.5 group-hover:text-co" />
          </Link>
        ))}
      </div>

      <p
        className={`${write} mt-7 -rotate-1 text-center font-hand text-[22px] font-semibold leading-none text-ink/75`}
        style={{ animationDelay: "700ms" }}
        aria-hidden="true"
      >
        per aspera ad astra
        <span className={`${seen ? "mm-pop" : "opacity-0"} ml-1.5 inline-block text-[18px] text-co`} style={{ animationDelay: "1300ms" }}>
          ✦
        </span>
      </p>
    </footer>
  );
}
