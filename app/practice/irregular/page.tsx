"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Icon } from "@/app/ui/Icon";
import { IRREGULAR_VERBS } from "@/lib/content/irregularVerbs";

const PER_ROUND = 10;
const STORAGE_KEY = "mimo.irregular.mastered.v1";
const COMMON_FIRST = ["be", "have", "do", "go", "get", "make", "say", "see", "come", "take", "know", "think", "give", "find", "tell", "become", "show", "leave", "feel", "put", "bring", "begin", "keep", "hold", "write", "stand", "hear", "let", "mean", "set", "meet", "run", "pay", "sit", "speak", "lie", "lead", "read", "grow", "lose"];
const BY_BASE = new Map(IRREGULAR_VERBS.map((verb) => [verb.base, verb] as const));
const STUDY_VERBS = [
  ...COMMON_FIRST.flatMap((base) => { const verb = BY_BASE.get(base); return verb ? [verb] : []; }),
  ...IRREGULAR_VERBS.filter((verb) => !COMMON_FIRST.includes(verb.base)),
];
const CONTEXT: Record<string, { past: [string, string]; perfect: [string, string] }> = {
  be: { past: ["Yesterday, I", "at home."], perfect: ["I have", "here all day."] },
  have: { past: ["Yesterday, I", "a busy day."], perfect: ["I have", "many busy days."] },
  do: { past: ["Yesterday, I", "my homework."], perfect: ["I have", "it before."] },
  go: { past: ["Yesterday, I", "to school."], perfect: ["I have", "there before."] },
  get: { past: ["Yesterday, I", "a message."], perfect: ["I have", "many messages today."] },
  make: { past: ["Yesterday, I", "some tea."], perfect: ["I have", "tea for my friends."] },
  say: { past: ["Yesterday, I", "hello."], perfect: ["I have", "hello many times."] },
  see: { past: ["Yesterday, I", "my friend."], perfect: ["I have", "her before."] },
  come: { past: ["Yesterday, I", "home late."], perfect: ["I have", "home late before."] },
  take: { past: ["Yesterday, I", "the bus."], perfect: ["I have", "this bus before."] },
  know: { past: ["Yesterday, I", "the answer."], perfect: ["I have", "the answer before."] },
  think: { past: ["Yesterday, I", "about it."], perfect: ["I have", "about it before."] },
  give: { past: ["Yesterday, I", "her a book."], perfect: ["I have", "her books before."] },
  find: { past: ["Yesterday, I", "my keys."], perfect: ["I have", "my keys here before."] },
  tell: { past: ["Yesterday, I", "him the news."], perfect: ["I have", "him the news before."] },
  become: { past: ["Yesterday, it", "cold."], perfect: ["It has", "cold before."] },
  show: { past: ["Yesterday, I", "them my work."], perfect: ["I have", "them my work before."] },
  leave: { past: ["Yesterday, I", "home early."], perfect: ["I have", "home early before."] },
  feel: { past: ["Yesterday, I", "tired."], perfect: ["I have", "tired before."] },
  put: { past: ["Yesterday, I", "it on the table."], perfect: ["I have", "it there before."] },
  bring: { past: ["Yesterday, I", "my book."], perfect: ["I have", "it before."] },
  begin: { past: ["Yesterday, we", "the lesson."], perfect: ["We have", "lessons like this before."] },
  keep: { past: ["Yesterday, I", "the letter."], perfect: ["I have", "every letter."] },
  hold: { past: ["Yesterday, I", "her hand."], perfect: ["I have", "her hand before."] },
  write: { past: ["Yesterday, I", "a letter."], perfect: ["I have", "many letters."] },
  stand: { past: ["Yesterday, I", "near the door."], perfect: ["I have", "here before."] },
  hear: { past: ["Yesterday, I", "a noise."], perfect: ["I have", "that noise before."] },
  let: { past: ["Yesterday, I", "him go."], perfect: ["I have", "him go before."] },
  mean: { past: ["Yesterday, I", "it."], perfect: ["I have", "that before."] },
  set: { past: ["Yesterday, I", "the table."], perfect: ["I have", "it before."] },
  meet: { past: ["Yesterday, I", "my teacher."], perfect: ["I have", "her before."] },
  run: { past: ["Yesterday, I", "five kilometres."], perfect: ["I have", "this route before."] },
  pay: { past: ["Yesterday, I", "for lunch."], perfect: ["I have", "for lunch here before."] },
  sit: { past: ["Yesterday, I", "by the window."], perfect: ["I have", "here before."] },
  speak: { past: ["Yesterday, I", "to the class."], perfect: ["I have", "to them before."] },
  lie: { past: ["Yesterday, I", "on the bed."], perfect: ["I have", "here before."] },
  lead: { past: ["Yesterday, she", "the team."], perfect: ["She has", "us before."] },
  read: { past: ["Yesterday, I", "a story."], perfect: ["I have", "it before."] },
  grow: { past: ["Last year, the plant", "tall."], perfect: ["It has", "well this year."] },
  lose: { past: ["Yesterday, I", "my keys."], perfect: ["I have", "them before."] },
  eat: { past: ["Yesterday, I", "lunch at home."], perfect: ["I have", "there before."] },
  drink: { past: ["Yesterday, I", "a cup of tea."], perfect: ["I have", "tea here before."] },
  drive: { past: ["Yesterday, I", "to work."], perfect: ["I have", "that road before."] },
  fall: { past: ["Yesterday, the rain", "all day."], perfect: ["It has", "all night before."] },
  break: { past: ["Yesterday, I", "a glass."], perfect: ["I have", "many glasses."] },
  buy: { past: ["Yesterday, I", "a new book."], perfect: ["I have", "books here before."] },
  catch: { past: ["Yesterday, I", "the ball."], perfect: ["I have", "it before."] },
  choose: { past: ["Yesterday, I", "the blue one."], perfect: ["I have", "that one before."] },
  cut: { past: ["Yesterday, I", "the paper."], perfect: ["I have", "paper like this before."] },
  draw: { past: ["Yesterday, I", "a small house."], perfect: ["I have", "many houses."] },
  fly: { past: ["Yesterday, we", "to London."], perfect: ["We have", "there before."] },
  forget: { past: ["Yesterday, I", "my password."], perfect: ["I have", "it before."] },
  forgive: { past: ["Yesterday, she", "her friend."], perfect: ["She has", "him before."] },
  freeze: { past: ["Last night, the lake", "over."], perfect: ["It has", "over before."] },
  hide: { past: ["Yesterday, I", "the key."], perfect: ["I have", "it here before."] },
  hit: { past: ["Yesterday, the ball", "the window."], perfect: ["It has", "the window before."] },
  hurt: { past: ["Yesterday, I", "my arm."], perfect: ["I have", "it before."] },
  ride: { past: ["Yesterday, I", "my bike."], perfect: ["I have", "this bike before."] },
  ring: { past: ["Yesterday, the phone", "twice."], perfect: ["It has", "twice before."] },
  rise: { past: ["Yesterday, the sun", "at six."], perfect: ["It has", "early before."] },
  sell: { past: ["Yesterday, I", "my old bike."], perfect: ["I have", "many bikes."] },
  send: { past: ["Yesterday, I", "a message."], perfect: ["I have", "many messages."] },
  shake: { past: ["Yesterday, I", "the bottle."], perfect: ["I have", "it before."] },
  sing: { past: ["Yesterday, we", "a song."], perfect: ["We have", "this song before."] },
  sleep: { past: ["Yesterday, I", "for eight hours."], perfect: ["I have", "well here before."] },
  swim: { past: ["Yesterday, I", "in the sea."], perfect: ["I have", "here before."] },
  teach: { past: ["Yesterday, she", "us English."], perfect: ["She has", "us before."] },
  throw: { past: ["Yesterday, I", "the ball."], perfect: ["I have", "it before."] },
  understand: { past: ["Yesterday, I", "the question."], perfect: ["I have", "this question before."] },
  wear: { past: ["Yesterday, I", "my blue coat."], perfect: ["I have", "it many times."] },
  win: { past: ["Yesterday, our team", "the game."], perfect: ["It has", "many games."] },
};

type Mode = "home" | "session" | "list" | "done";
type Result = { past: boolean; participle: boolean };
const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z]/g, "");
const matches = (value: string, answers: string[]) => answers.some((answer) => normalize(value) === normalize(answer));

export default function IrregularVerbsPage() {
  const [mode, setMode] = useState<Mode>("home");
  const [batch, setBatch] = useState(0);
  const [queue, setQueue] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [past, setPast] = useState("");
  const [participle, setParticiple] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [retried, setRetried] = useState<Set<string>>(new Set());
  const [score, setScore] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [masteredCount, setMasteredCount] = useState(0);
  const batchCount = Math.ceil(STUDY_VERBS.length / PER_ROUND);
  const startAt = batch * PER_ROUND;
  const batchVerbs = STUDY_VERBS.slice(startAt, startAt + PER_ROUND);
  const current = STUDY_VERBS[queue[index]];
  const context = current ? CONTEXT[current.base] ?? { past: ["Yesterday, they", "."], perfect: ["They have", "before."] } : null;
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return IRREGULAR_VERBS.filter((verb) => !query || `${verb.base} ${verb.meaning}`.toLowerCase().includes(query));
  }, [search]);

  useEffect(() => {
    try { setMasteredCount((JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") as string[]).length); } catch { /* Progress is optional. */ }
  }, []);

  function startRound() {
    setQueue(batchVerbs.map((_, i) => startAt + i));
    setIndex(0); setPast(""); setParticiple(""); setResult(null); setRetried(new Set()); setScore({}); setMode("session");
  }

  function goHome() { setMode("home"); setIndex(0); setResult(null); }

  function next() {
    if (index + 1 >= queue.length) { setMode("done"); setResult(null); return; }
    setIndex((i) => i + 1); setPast(""); setParticiple(""); setResult(null);
  }

  function checkAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (result || !current) return;
    const nextResult = { past: matches(past, current.past), participle: matches(participle, current.participle) };
    setResult(nextResult);
    setScore((old) => ({ ...old, [current.base]: nextResult.past && nextResult.participle }));
    if ((!nextResult.past || !nextResult.participle) && !retried.has(current.base)) {
      setRetried((old) => new Set(old).add(current.base));
      setQueue((old) => [...old, queue[index]]);
    }
    if (nextResult.past && nextResult.participle) {
      try {
        const previous = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") as string[];
        if (!previous.includes(current.base)) {
          const updated = [...previous, current.base];
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          setMasteredCount(updated.length);
        }
      } catch { /* The exercise works without saved progress. */ }
    }
  }

  function renderList() {
    return (
      <div className="flex flex-col gap-4 pop">
        <button type="button" onClick={goHome} className="tap inline-flex min-h-10 items-center gap-2 self-start text-[14px] text-mute"><Icon name="back" size={18} /> Irregular verbs</button>
        <div><h1 className="headword text-[32px]">Tüm fiiller</h1><p className="mt-1 text-[14px] text-mute">V1: temel biçim · V2: geçmiş · V3: have / has ile</p></div>
        <input className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Fiil veya anlam ara" aria-label="Fiil ara" />
        <div className="grid gap-2 sm:grid-cols-2">
          {filtered.map((verb) => (
            <article key={verb.base} className="card flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0"><p className="font-semibold">{verb.base}<span className="ml-2 font-normal text-mute">{verb.meaning}</span></p><p className="mt-1 text-[13px] text-mute">{verb.past.join(" / ")} <span className="px-1">·</span> {verb.participle.join(" / ")}</p></div>
            </article>
          ))}
        </div>
        {!filtered.length && <p className="py-6 text-center text-mute">Eşleşme yok.</p>}
      </div>
    );
  }

  if (mode === "list") return renderList();

  if (mode === "home") return (
    <div className="flex flex-col gap-5 pop">
      <Link href="/practice" className="tap inline-flex min-h-10 items-center gap-2 self-start text-[14px] text-mute"><Icon name="back" size={18} /> Pratik</Link>
      <header>
        <p className="label">Pratik · Grammar</p>
        <h1 className="headword mt-1 text-[34px]">Irregular verbs</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-mute">Boşlukları kendin doldur. Her fiili geçmiş zaman ve have / has ile bir cümlede kullan.</p>
      </header>

      <section className="card p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="label">Kısa çalışma</p><h2 className="mt-1 text-[21px] font-semibold">10 fiil · yaklaşık 3 dakika</h2><p className="mt-1 text-[14px] text-mute">Yanlış yaptığın fiiller turun sonuna geri gelir.</p></div>
          <span className="rounded-full bg-soft px-3 py-1 text-[13px] text-mute">{masteredCount} hatırlanan</span>
        </div>
        <label className="label mt-5 block" htmlFor="verb-batch">Çalışma grubu</label>
        <div className="mt-1 flex flex-col gap-2 sm:flex-row">
          <select id="verb-batch" className="input sm:max-w-[260px]" value={batch} onChange={(event) => setBatch(Number(event.target.value))}>
            {Array.from({ length: batchCount }, (_, i) => <option key={i} value={i}>Grup {i + 1} · {Math.min(i * PER_ROUND + 1, STUDY_VERBS.length)}–{Math.min((i + 1) * PER_ROUND, STUDY_VERBS.length)}</option>)}
          </select>
          <button type="button" className="btn btn-primary flex-1" onClick={startRound}>Boşluk doldurmaya başla <Icon name="arrow" size={18} /></button>
        </div>
      </section>

      <section className="rounded-2xl bg-soft p-5">
        <h2 className="font-semibold">Nasıl çalışıyor?</h2>
        <div className="mt-3 grid gap-3 text-[14px] text-mute sm:grid-cols-3">
          <p><b className="text-ink">1.</b> Cümlenin anlamından fiili hatırla.</p>
          <p><b className="text-ink">2.</b> V2 ve V3 boşluklarını doldurup kontrol et.</p>
          <p><b className="text-ink">3.</b> Yanlışlar tur sonunda yeniden gelir.</p>
        </div>
      </section>

      <button type="button" onClick={() => setMode("list")} className="tap card flex min-h-[58px] items-center justify-between px-4 text-left hover:border-co">
        <span><b>Tüm fiilleri gör</b><span className="ml-2 text-[14px] text-mute">{IRREGULAR_VERBS.length} fiil ve alternatif biçimler</span></span><Icon name="arrow" className="text-co" />
      </button>
    </div>
  );

  if (mode === "done") {
    const correctCount = Object.values(score).filter(Boolean).length;
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-[560px] flex-col justify-center gap-4 pop">
        <p className="label">Tur tamamlandı</p><h1 className="headword text-[34px]">Güzel çalışma.</h1>
        <p className="text-[16px] text-mute">{correctCount} / {batchVerbs.length} fiilin V2 ve V3 biçimini doğru tamamladın. Yanlışlar da tur içinde tekrar geldi.</p>
        <button type="button" onClick={startRound} className="btn btn-primary w-full">Bu grubu yeniden çöz</button>
        <button type="button" onClick={goHome} className="tap min-h-11 text-[14px] text-mute underline">Çalışma gruplarına dön</button>
      </section>
    );
  }

  if (!current || !context) return null;
  const pastCorrect = result?.past;
  const participleCorrect = result?.participle;
  const atEnd = index + 1 === queue.length;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-[640px] flex-col gap-5 pop">
      <button type="button" onClick={goHome} className="tap inline-flex min-h-10 items-center gap-2 self-start text-[14px] text-mute"><Icon name="back" size={18} /> Çalışmadan çık</button>
      <div className="flex items-center justify-between text-[14px] text-mute"><span>Grup {batch + 1}</span><span>{index + 1} / {queue.length}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full bg-co transition-all" style={{ width: `${(index + 1) / queue.length * 100}%` }} /></div>

      <form className="card flex flex-1 flex-col p-5 md:p-7" onSubmit={checkAnswer}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-soft px-2.5 py-1 text-[14px] font-semibold text-co">{current.base}</span>
          <span className="text-[14px] text-mute">{current.meaning}</span>
        </div>
        <p className="mt-6 text-[14px] text-mute">Mini pasajı tamamla</p>

        <div className="mt-3 flex flex-col gap-4 rounded-2xl bg-soft p-4 text-[18px] leading-[2.4] sm:p-5 sm:text-[20px]">
          <p>{context.past[0]} <input aria-label="Past Simple boşluğu" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={!!result} className={`inline-block w-[120px] rounded-lg border bg-paper px-2 py-0.5 text-center font-semibold outline-none focus:border-co ${pastCorrect === undefined ? "border-line" : pastCorrect ? "border-ok text-ok" : "border-bad text-bad"}`} value={past} onChange={(event) => setPast(event.target.value)} /> {context.past[1]}</p>
          <p>{context.perfect[0]} <input aria-label="Past Participle boşluğu" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={!!result} className={`inline-block w-[120px] rounded-lg border bg-paper px-2 py-0.5 text-center font-semibold outline-none focus:border-co ${participleCorrect === undefined ? "border-line" : participleCorrect ? "border-ok text-ok" : "border-bad text-bad"}`} value={participle} onChange={(event) => setParticiple(event.target.value)} /> {context.perfect[1]}</p>
        </div>

        {result && (
          <div className="mt-4 rounded-xl border border-line px-4 py-3 text-[14px] pop" aria-live="polite">
            <p className={pastCorrect ? "font-medium text-ok" : "font-medium text-bad"}>V2: {pastCorrect ? "Doğru" : `Doğru biçim: ${current.past.join(" / ")}`}</p>
            <p className={`mt-1 ${participleCorrect ? "font-medium text-ok" : "font-medium text-bad"}`}>V3: {participleCorrect ? "Doğru" : `Doğru biçim: ${current.participle.join(" / ")}`}</p>
            <p className="mt-2 text-mute">V2 geçmişte olanı anlatır. V3, burada have / has ile kullanılır.</p>
          </div>
        )}

        <div className="mt-auto pt-6">
          {!result ? (
            <button type="submit" className="btn btn-primary w-full" disabled={!past.trim() || !participle.trim()}>Cevapları kontrol et</button>
          ) : (
            <button type="button" className="btn btn-primary w-full" onClick={next}>{atEnd ? "Sonucu gör" : "Sonraki cümle"} <Icon name="arrow" size={18} /></button>
          )}
        </div>
      </form>
    </div>
  );
}
