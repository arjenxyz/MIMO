"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/app/ui/Icon";
import { IDEAS, MOVES, REPAIRS, STYLES, designPrompt, motionPrompt, moveRepairs, type Style, type Way } from "@/lib/designPrompt";
import type { ItemKind } from "@/lib/market";

const PROMPT: Record<ItemKind, { tr: string; en: string }> = {
  frame: { tr: "Çerçeve promptu", en: "Prompt for a frame" },
  card: { tr: "Kart promptu", en: "Prompt for a card" },
  banner: { tr: "Banner promptu", en: "Prompt for a banner" },
};

/** A few choices next to each other; one is on. */
function Choice<T extends string>({ label, now, all, onPick }: { label: string; now: T; all: { id: T; name: string }[]; onPick: (id: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label}>
      <p className="mb-1.5 text-[15px] font-semibold" aria-hidden="true">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {all.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={now === x.id} onClick={() => onPick(x.id)} className={`tap min-h-[44px] rounded-full px-4 text-[15px] font-semibold ${now === x.id ? "bg-ink text-paper" : "bg-soft hover:bg-line"}`}>
            {x.name}
          </button>
        ))}
      </div>
    </div>
  );
}

const MOTION = { tr: "Hareket promptu", en: "Prompt for the movement" };
const SHEETS: Record<ItemKind, { tr: string; en: string }> = {
  frame: { tr: "Kare kare çerçeve promptu", en: "Prompt for a frame, step by step" },
  card: { tr: "Kare kare kart promptu", en: "Prompt for a card, step by step" },
  banner: { tr: "Kare kare banner promptu", en: "Prompt for a banner, step by step" },
};
const NOTE: Record<Way, { tr: string; en: string }> = {
  still: { tr: "Tek prompt, tek resim.", en: "One prompt, one picture." },
  video: { tr: "Daha akıcı olur. Önce resmi yaptırırsın, sonra resimden video yapan bir yapay zekâya verirsin. Videoyu burada GIF’e çeviririz.", en: "It moves more softly. First you make the picture, then you give it to an AI that makes videos from pictures. We turn the video into a GIF here." },
  sheet: { tr: "Video aracı gerekmez. Yapay zekâ hareketin adımlarını tek resme yan yana çizer, biz burada birleştirip GIF yaparız. En çok piksel çizimde işe yarar.", en: "You need no video tool. The AI draws the steps of the movement next to each other in one picture, and we put them together as a GIF here. It works best with pixel art." },
};
const NEXT: Record<Way, { tr: string[]; en: string[] }> = {
  still: {
    tr: ["Resmi en büyük haliyle indir. Ekran görüntüsü alma.", "Aşağıda “Tasarımını dene” bölümünde seç ve “Hazır hale getir”e bas. Ölçüye göre keseriz. Çerçevenin ortası ve dışı pembe gelebilir; bu bilerek, orayı biz siler ve şeffaf yaparız.", "Beğendiysen hazır dosyayı indir ve gönder. Mektupta hangi yapay zekâyı kullandığını yaz."],
    en: ["Save the picture in its biggest size. Don’t take a screenshot.", "Choose it in “Try your design” below and press “Make it fit”. We cut it to the right size. The middle and the outside of a frame may be pink: that is on purpose, and we make them clear.", "If you like it, save the finished file and send it. Say in the letter which AI you used."],
  },
  video: {
    tr: ["Birinci promptla resmi yaptır ve en büyük haliyle indir. Çerçevenin boş yerleri pembe gelir; bu bilerek, silme. Videoda şeffaflık olmaz, pembeyi en sonda biz sileriz.", "Resmi, resimden video yapan bir yapay zekâya yükle ve ikinci promptu yapıştır. En kısa süreyi ve sessizi seç.", "Gelen videoyu aşağıda “Tasarımını dene” bölümünde seç ve “GIF’e çevir”e bas. Ölçüyü, döngüyü ve çerçevenin boş ortasını biz hallederiz.", "Beğendiysen hazır GIF’i indir ve gönder. Mektupta hangi yapay zekâyı kullandığını yaz."],
    en: ["Make the picture with the first prompt and save it in its biggest size. The empty parts of a frame are pink on purpose: leave them. A video can’t be transparent, so we take the pink out at the end.", "Give the picture to an AI that makes videos from pictures, and paste the second prompt. Choose the shortest length and no sound.", "Choose the video in “Try your design” below and press “Turn it into a GIF”. We do the size, the loop and the empty middle of a frame.", "If you like it, save the finished GIF and send it. Say in the letter which AI you used."],
  },
  sheet: {
    tr: ["Promptu resim yapan bir yapay zekâya yapıştır. Bütün sayfayı en büyük haliyle indir, kesme. Çerçevenin boş yerleri pembe gelir; onu biz sileriz.", "Aşağıda “Tasarımını dene” bölümünde seç ve “Karelerden GIF yap”a bas. Kareleri üst üste oturtur, titremeyi azaltırız.", "Beğendiysen hazır GIF’i indir ve gönder. Mektupta hangi yapay zekâyı kullandığını yaz."],
    en: ["Paste the prompt into an AI that makes pictures. Save the whole sheet in its biggest size, and don’t cut it. The empty parts of a frame are pink; we take that out.", "Choose it in “Try your design” below and press “Make a GIF from the steps”. We put the steps exactly on top of each other, so it shakes less.", "If you like it, save the finished GIF and send it. Say in the letter which AI you used."],
  },
};

/** For people who make their picture with an AI: long prompts for each kind of thing, still or moving, ready to be copied. */
export function AiPart({ kind, tr, tabs }: { kind: ItemKind; tr: boolean; /** What they make: a frame, a card or a banner. */ tabs: ReactNode }) {
  const [idea, setIdea] = useState("");
  const [moves, setMoves] = useState("");
  const [style, setStyle] = useState<Style>("pixel");
  const [way, setWay] = useState<Way>("still");
  const [dark, setDark] = useState(true);
  const [copied, setCopied] = useState<{ id: string; ok: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const lang = tr ? "tr" : "en";
  const eg = tr ? "Örneğin" : "For example";
  const prompts = [
    { id: "picture", name: way === "sheet" ? SHEETS[kind][lang] : PROMPT[kind][lang], text: designPrompt(kind, { idea, style, dark, way, moves }) },
    ...(way === "video" ? [{ id: "motion", name: MOTION[lang], text: motionPrompt(kind, { style, moves }) }] : []),
  ];

  async function copy(id: string, words: string) {
    const ok = await (navigator.clipboard?.writeText(words) ?? Promise.reject()).then(() => true, () => false);
    // Where copying isn't allowed the prompt is marked, so they can copy it themselves.
    const box = document.getElementById(`prompt-${id}`);
    if (!ok && box) getSelection()?.selectAllChildren(box);
    setCopied({ id, ok });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 2600);
  }
  const said = (id: string, idle: string) => (copied?.id !== id ? idle : copied.ok ? (tr ? "Kopyalandı" : "Copied") : tr ? "Seçip kopyala" : "Select and copy");

  return (
    <>
      <p className="mt-2 max-w-[62ch] text-[16px] leading-7">
        {tr
          ? "Çizemiyorsan sorun değil. Ne istediğini yaz, promptu kopyala ve bir yapay zekâya yapıştır. Her birinin promptu ayrı: ölçüler, boş kalacak yerler ve kurallar içinde."
          : "You can’t draw? No problem. Say what you want, copy the prompt and paste it into an AI. Each kind has its own prompt, with the sizes, the empty places and the rules in it."}
      </p>
      <div className="mt-5">{tabs}</div>

      <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Choice
            label={tr ? "Hareket etsin mi?" : "Should it move?"}
            now={way}
            onPick={setWay}
            all={[
              { id: "still", name: tr ? "Hayır, dursun" : "No, still" },
              { id: "video", name: tr ? "Evet, video ile" : "Yes, with a video" },
              { id: "sheet", name: tr ? "Evet, kare kare" : "Yes, step by step" },
            ]}
          />
          <p className="mt-2.5 max-w-[62ch] text-[15px] leading-relaxed text-mute" aria-live="polite">
            {NOTE[way][lang]}
          </p>
        </div>
        <label className={`block ${way === "still" ? "sm:col-span-2" : ""}`}>
          <span className="mb-1.5 block text-[15px] font-semibold">{tr ? "Ne olsun?" : "What should it be?"}</span>
          <input value={idea} maxLength={200} onChange={(e) => setIdea(e.target.value)} placeholder={`${eg}: ${IDEAS[kind][lang]}`} className="input" />
        </label>
        {way !== "still" && (
          <label className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">{tr ? "Ne kıpırdasın?" : "What should move?"}</span>
            <input value={moves} maxLength={200} onChange={(e) => setMoves(e.target.value)} placeholder={`${eg}: ${MOVES[kind][lang]}`} className="input" />
          </label>
        )}
        <Choice label={tr ? "Çizim tarzı" : "Style"} now={style} onPick={setStyle} all={STYLES.map((s) => ({ id: s.id, name: s[lang] }))} />
        {kind === "card" && (
          <Choice
            label={tr ? "Resim" : "Picture"}
            now={dark ? "dark" : "light"}
            onPick={(x) => setDark(x === "dark")}
            all={[
              { id: "dark", name: tr ? "Koyu, yazılar beyaz" : "Dark, white words" },
              { id: "light", name: tr ? "Açık, yazılar koyu" : "Light, dark words" },
            ]}
          />
        )}
      </div>

      {prompts.map((p, i) => (
        <div key={p.id} className="mt-6 overflow-hidden rounded-[22px] ring-1 ring-line">
          <div className="flex items-center gap-3 bg-soft py-2.5 pl-5 pr-2.5">
            <h3 className="min-w-0 flex-1 font-show text-[18px] font-bold leading-tight">
              {prompts.length > 1 ? `${i + 1}. ` : ""}
              {p.name}
            </h3>
            <button type="button" onClick={() => void copy(p.id, p.text)} aria-label={copied?.id === p.id ? undefined : `${tr ? "Kopyala" : "Copy"}: ${p.name}`} className="btn btn-primary press min-h-[46px] shrink-0 px-5 text-[16px]">
              <Icon name={copied?.id === p.id && copied.ok ? "check" : "copy"} size={18} /> {said(p.id, tr ? "Kopyala" : "Copy")}
            </button>
          </div>
          <pre id={`prompt-${p.id}`} tabIndex={0} role="region" aria-label={p.name} lang="en" className={`${prompts.length > 1 ? "max-h-[300px]" : "max-h-[400px]"} overflow-y-auto whitespace-pre-wrap break-words px-5 py-4 font-sans text-[15px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-co`}>
            {p.text}
          </pre>
        </div>
      ))}
      <p role="status" className="sr-only">
        {copied ? said(copied.id, "") : ""}
      </p>
      <p className="mt-2.5 max-w-[62ch] text-[14.5px] leading-relaxed text-mute">
        {tr ? "Promptlar İngilizce, çünkü bu araçlar İngilizceyi daha iyi anlıyor. Sen fikrini Türkçe yazabilirsin." : "These tools understand English best. You can write your idea in Turkish too."}
      </p>

      <h3 className="mt-8 font-show text-[20px] font-bold leading-tight">{tr ? "Adım adım" : "Step by step"}</h3>
      <ol className="mt-3 max-w-[64ch] list-decimal space-y-2 pl-5 text-[16px] leading-7 marker:font-semibold marker:text-co">
        {NEXT[way][lang].map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>

      <h3 className="mt-8 font-show text-[20px] font-bold leading-tight">{tr ? "Tam olmadıysa bunu yaz" : "Not right yet? Write this"}</h3>
      <ul className="mt-2 border-b border-line">
        {(way === "still" ? REPAIRS[kind] : moveRepairs(kind, way)).map((r) => (
          <li key={r.en} className="flex items-start gap-3 border-t border-line py-3.5">
            <span className="min-w-0 flex-1">
              <b className="block text-[16px] leading-snug">{r[lang]}</b>
              <span lang="en" className="mt-1 block text-[14.5px] leading-relaxed text-mute">
                {r.say}
              </span>
            </span>
            <button type="button" onClick={() => void copy(r.en, r.say)} aria-label={`${tr ? "Kopyala" : "Copy"}: ${r[lang]}`} className="tap inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-soft px-3 text-[14.5px] font-semibold hover:bg-line">
              <Icon name={copied?.id === r.en && copied.ok ? "check" : "copy"} size={17} />
              <span className="max-sm:sr-only">{said(r.en, tr ? "Kopyala" : "Copy")}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
