"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/app/ui/Icon";
import { IDEAS, REPAIRS, STYLES, designPrompt, type Style } from "@/lib/designPrompt";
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

/** For people who make their picture with an AI: a long prompt for each kind of thing, ready to be copied. */
export function AiPart({ kind, tr, tabs }: { kind: ItemKind; tr: boolean; /** What they make: a frame, a card or a banner. */ tabs: ReactNode }) {
  const [idea, setIdea] = useState("");
  const [style, setStyle] = useState<Style>("pixel");
  const [dark, setDark] = useState(true);
  const [copied, setCopied] = useState<{ id: string; ok: boolean } | null>(null);
  const box = useRef<HTMLPreElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const lang = tr ? "tr" : "en";
  const text = designPrompt(kind, { idea, style, dark });

  async function copy(id: string, words: string) {
    const ok = await (navigator.clipboard?.writeText(words) ?? Promise.reject()).then(() => true, () => false);
    // Where copying isn't allowed the prompt is marked, so they can copy it themselves.
    if (!ok && id === "prompt" && box.current) getSelection()?.selectAllChildren(box.current);
    setCopied({ id, ok });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 2600);
  }
  const said = (id: string, idle: string) => (copied?.id !== id ? idle : copied.ok ? (tr ? "Kopyalandı" : "Copied") : tr ? "Seçip kopyala" : "Select and copy");

  return (
    <>
      <p className="mt-2 max-w-[62ch] text-[16px] leading-7">
        {tr
          ? "Çizemiyorsan sorun değil. Ne istediğini yaz, promptu kopyala ve resim yapan bir yapay zekâya yapıştır. Her birinin promptu ayrı: ölçüler, boş kalacak yerler ve kurallar içinde."
          : "You can’t draw? No problem. Say what you want, copy the prompt and paste it into an AI that makes pictures. Each kind has its own prompt, with the sizes, the empty places and the rules in it."}
      </p>
      <div className="mt-5">{tabs}</div>

      <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-[15px] font-semibold">{tr ? "Ne olsun?" : "What should it be?"}</span>
          <input value={idea} maxLength={200} onChange={(e) => setIdea(e.target.value)} placeholder={`${tr ? "Örneğin" : "For example"}: ${IDEAS[kind][lang]}`} className="input" />
        </label>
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

      <div className="mt-6 overflow-hidden rounded-[22px] ring-1 ring-line">
        <div className="flex items-center gap-3 bg-soft py-2.5 pl-5 pr-2.5">
          <h3 className="min-w-0 flex-1 font-show text-[18px] font-bold leading-tight">{PROMPT[kind][lang]}</h3>
          <button type="button" onClick={() => void copy("prompt", text)} className="btn btn-primary press min-h-[46px] shrink-0 px-5 text-[16px]">
            <Icon name={copied?.id === "prompt" && copied.ok ? "check" : "copy"} size={18} /> {said("prompt", tr ? "Kopyala" : "Copy")}
          </button>
        </div>
        <pre ref={box} tabIndex={0} role="region" aria-label={PROMPT[kind][lang]} lang="en" className="max-h-[400px] overflow-y-auto whitespace-pre-wrap break-words px-5 py-4 font-sans text-[15px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-co">
          {text}
        </pre>
      </div>
      <p role="status" className="sr-only">
        {copied ? said(copied.id, "") : ""}
      </p>
      <p className="mt-2.5 max-w-[62ch] text-[14.5px] leading-relaxed text-mute">
        {tr ? "Prompt İngilizce, çünkü resim araçları İngilizceyi daha iyi anlıyor. Sen fikrini Türkçe yazabilirsin." : "Picture tools understand English best. You can write your idea in Turkish too."}
      </p>

      <h3 className="mt-8 font-show text-[20px] font-bold leading-tight">{tr ? "Resim gelince" : "When you have the picture"}</h3>
      <ol className="mt-3 max-w-[64ch] list-decimal space-y-2 pl-5 text-[16px] leading-7 marker:font-semibold marker:text-co">
        {(tr
          ? ["Resmi en büyük haliyle indir. Ekran görüntüsü alma.", "Aşağıda “Tasarımını dene” bölümünde seç ve “Hazır hale getir”e bas. Ölçüye göre keseriz, çerçevenin ortasını ve dışını açarız.", "Beğendiysen hazır dosyayı indir ve gönder. Mektupta hangi yapay zekâyı kullandığını yaz."]
          : ["Save the picture in its biggest size. Don’t take a screenshot.", "Choose it in “Try your design” below and press “Make it fit”. We cut it to the right size, and empty the middle and the outside of a frame.", "If you like it, save the finished file and send it. Say in the letter which AI you used."]
        ).map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>

      <h3 className="mt-8 font-show text-[20px] font-bold leading-tight">{tr ? "Tam olmadıysa bunu yaz" : "Not right yet? Write this"}</h3>
      <ul className="mt-2 border-b border-line">
        {REPAIRS[kind].map((r) => (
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
