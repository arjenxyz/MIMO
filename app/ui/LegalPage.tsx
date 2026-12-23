"use client";

import Link from "next/link";
import { useState } from "react";
import { longDate, type Coming } from "@/lib/legal/changes";
import { LEGAL_DATE, pieces, type Lang, type LegalText } from "@/lib/legal/types";
import { PondPage } from "@/app/ui/pond/PondPage";
import { BOAT, BUOY } from "@/lib/pondSpots";

const PAGES = [
  { href: "/privacy", tr: "Gizlilik", en: "Privacy" },
  { href: "/terms", tr: "Kullanım şartları", en: "Terms" },
  { href: "/rules", tr: "Topluluk kuralları", en: "Community rules" },
  { href: "/licenses", tr: "Lisanslar", en: "Licences" },
];

const link = "font-medium text-co underline decoration-co/40 underline-offset-4 hover:decoration-co";

function Line({ text }: { text: string }) {
  return (
    <>
      {pieces(text).map((p, i) =>
        p.href?.startsWith("/") ? (
          <Link key={i} href={p.href} className={link}>
            {p.text}
          </Link>
        ) : p.href ? (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className={link}>
            {p.text}
          </a>
        ) : p.bold ? (
          <strong key={i}>{p.text}</strong>
        ) : (
          p.text
        ),
      )}
    </>
  );
}

/** A legal text in Turkish (the one that counts) and English, with its contents on top. */
export function LegalPage({ text, since, next, path }: { text: LegalText; since: string | null; next: Coming | null; path: string }) {
  const [lang, setLang] = useState<Lang>("tr");
  const [ahead, setAhead] = useState(false);
  const doc = (ahead && next ? next.text : text)[lang];
  const tr = lang === "tr";
  return (
    <PondPage title={<span lang={lang}>{doc.title}</span>} longTitle={doc.title.length > 24} note={`${tr ? "Son güncelleme" : "Last updated"}: ${since ? longDate(since, lang) : LEGAL_DATE[lang]}`} spot={path === "/rules" ? BOAT : BUOY} max={720}>
      <article lang={lang}>
      <div role="group" aria-label="Dil / Language" className="inline-grid grid-cols-2 gap-1 rounded-2xl bg-soft p-1">
        {(["tr", "en"] as const).map((l) => (
          <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)} className={`tap min-h-[42px] rounded-xl px-5 text-[15px] font-semibold ${lang === l ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute"}`}>
            {l === "tr" ? "Türkçe" : "English"}
          </button>
        ))}
      </div>
      {next && (
        <section aria-label={tr ? "Yaklaşan değişiklik" : "Coming change"} className="mt-5 rounded-2xl bg-hl/50 p-4 text-[15.5px] leading-relaxed">
          <p className="font-semibold">{tr ? `Bu metin ${longDate(next.effective, lang)} tarihinde değişecek.` : `This text will change on ${longDate(next.effective, lang)}.`}</p>
          <ul className="mt-1.5 list-disc pl-5">
            {next.points[lang].map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <button type="button" aria-pressed={ahead} onClick={() => setAhead(!ahead)} className="press tap mt-3 min-h-[44px] rounded-xl bg-paper px-4 font-semibold text-co">
            {ahead ? (tr ? "Şimdiki metni göster" : "Show today’s text") : tr ? "Yeni metni oku" : "Read the new text"}
          </button>
        </section>
      )}
      <p className="mt-6 text-[18px] leading-relaxed">{doc.intro}</p>

      <nav aria-label={tr ? "İçindekiler" : "On this page"} className="mt-6 border-y border-line py-3">
        <ul className="gap-8 text-[15px] sm:columns-2">
          {doc.sections.map((s) => (
            <li key={s.id} className="break-inside-avoid">
              <a href={`#${s.id}`} className="tap inline-flex min-h-[40px] items-center hover:text-co">
                {s.t}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {doc.sections.map((s) => (
        <section key={s.id} aria-labelledby={s.id} className="mt-9">
          <h2 id={s.id} className="headword scroll-mt-20 text-[25px] leading-tight md:scroll-mt-8">
            {s.t}
          </h2>
          {s.b.map((b, i) =>
            Array.isArray(b) ? (
              <ul key={i} className="mt-3 list-disc space-y-2 pl-5 text-[16px] leading-7 marker:text-co">
                {b.map((x) => (
                  <li key={x}>
                    <Line text={x} />
                  </li>
                ))}
              </ul>
            ) : (
              <p key={i} className="mt-3 text-[16px] leading-7">
                <Line text={b} />
              </p>
            ),
          )}
        </section>
      ))}

      <nav aria-label={tr ? "Diğer metinler" : "Other texts"} className="mt-10 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-4 text-[15px]">
        {PAGES.filter((p) => p.href !== path).map((p) => (
          <Link key={p.href} href={p.href} className={`${link} inline-flex min-h-[40px] items-center`}>
            {p[lang]}
          </Link>
        ))}
      </nav>
      </article>
    </PondPage>
  );
}
