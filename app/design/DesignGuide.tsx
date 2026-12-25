"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PondPage } from "@/app/ui/pond/PondPage";
import { Icon } from "@/app/ui/Icon";
import { Framed } from "@/app/announcements/Wear";
import { Face, type Member } from "@/app/announcements/Members";
import { ProfileFace } from "@/app/announcements/ProfileCard";
import { fitDesign, readDesign, template } from "@/lib/designFile";
import { SPEC, TYPES, checkDesign, type Design } from "@/lib/designSpec";
import { DOCK_THEMES, themeVars } from "@/lib/dockThemes";
import type { ItemKind, MarketItem } from "@/lib/market";
import { SCREEN } from "@/lib/pondSpots";
import { AiPart } from "./AiPart";

type Lang = "tr" | "en";
const MEMBER: Member = { key: "", name: "Mimo", pic: null, role: "verified", joined: "2026-08-20T00:00:00Z", online: true, you: false };
const NAMES: Record<ItemKind, Record<Lang, string>> = { frame: { tr: "Çerçeve", en: "Frame" }, card: { tr: "Kart", en: "Card" }, banner: { tr: "Banner", en: "Banner" } };
const ORDER: ItemKind[] = ["frame", "card", "banner"];
const H2 = "headword scroll-mt-20 text-[25px] leading-tight md:scroll-mt-8";

const about = (kind: ItemKind, tr: boolean): { what: string; file: string; points: string[] } => {
  const { frame, card, banner } = SPEC;
  if (kind === "frame")
    return tr
      ? {
          what: "Profil resminin etrafında durur; sohbette ve üye listesinde de görünür.",
          file: "PNG, WebP veya GIF. Ortası şeffaf. Hareket etsin istiyorsan GIF.",
          points: [
            `Tam ortada ${frame.face} piksellik bir daire boş kalır: kişinin yüzü oraya gelir.`,
            "Çizim bu daireye değsin, arada boşluk kalmasın. Kulak, şapka gibi şeyler dairenin kenarına biraz girebilir.",
            "Sohbette çok küçük görünür. İnce çizgi yerine kalın ve sade şekiller çiz.",
            "Piksel çizim yapıyorsan 52 × 52 çiz (daire 40), sonra yumuşatmadan 8 kat büyüt.",
          ],
        }
      : {
          what: "It stands around the profile picture, also in the chat and in the member list.",
          file: "PNG, WebP or GIF, with a clear middle. Use a GIF if it moves.",
          points: [
            `A circle of ${frame.face} pixels in the middle stays empty: the face is there.`,
            "Let your drawing touch the circle, with no gap. Ears or a hat may come a little over its edge.",
            "It is very small in the chat. Draw big, simple shapes, not thin lines.",
            "For pixel art, draw 52 × 52 (circle 40). Then make it 8 times bigger, without smoothing.",
          ],
        };
  if (kind === "card")
    return tr
      ? {
          what: "Profil kartının arka planı.",
          file: "PNG, WebP, JPG veya GIF. Dikey.",
          points: [
            `Üstteki ${card.under} piksel banner’ın altında kalır, görünmez.`,
            `En alttaki ${card.stage} piksel boş kalır ve net görünür. Önemli şeyleri oraya çiz: alçak ve yan yana.`,
            `Kartın boyu kişiye göre değişir: sağdan ve soldan ${card.edge} piksel kesilebilir. Alt taraf hiç kesilmez.`,
            "Ortada yazılar durur. Okunsunlar diye oraya yarı saydam bir renk koyuyoruz; renkler solar, küçük detaylar kaybolur.",
            "Resmin koyu mu açık mı olduğunu bize yaz. Koyu resimde yazılar beyaz olur.",
          ],
        }
      : {
          what: "The background of the profile card.",
          file: "PNG, WebP, JPG or GIF. Higher than it is wide.",
          points: [
            `The top ${card.under} pixels are under the banner. Nobody sees them.`,
            `The lowest ${card.stage} pixels stay free and clear. Draw the important things there: low, and next to each other.`,
            `Cards are not all the same height: up to ${card.edge} pixels of the left and right may be cut off. The bottom is never cut off.`,
            "The words are in the middle. We put a half clear colour there, so people can read them. Colours get softer and small details get lost.",
            "Tell us if the picture is dark or light. On a dark one the words are white.",
          ],
        };
  return tr
    ? {
        what: "Profil kartının üstündeki geniş resim.",
        file: "PNG, WebP, JPG veya GIF. Hareket etsin istiyorsan GIF.",
        points: [
          "Sol altta kişinin yüzü durur. Oraya önemli bir şey çizme; en iyi yer sağ taraf.",
          "Sağ üst köşede kapatma düğmesi var.",
          `Kenarlardan ${banner.edge} piksel kesilebilir.`,
        ],
      }
    : {
        what: "The wide picture at the top of the profile card.",
        file: "PNG, WebP, JPG or GIF. Use a GIF if it moves.",
        points: ["The face stands in the lower left. Draw nothing important there; the right side is the best place.", "The close button is in the upper right corner.", `Up to ${banner.edge} pixels of each edge may be cut off.`],
      };
};

/** The picture with the places to think of, and the same as a file. */
function Template({ kind, tr }: { kind: ItemKind; tr: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => setSrc(template(kind).toDataURL()), [kind]);
  const { w, h } = SPEC[kind];
  const save = (k: number) =>
    template(kind, k).toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `mimo-${kind}-${w * k}x${h * k}-v${SPEC.version}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }, "image/png");
  return (
    <div>
      <div className="overflow-hidden rounded-2xl ring-1 ring-line" style={{ aspectRatio: `${w} / ${h}` }}>
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={tr ? "Şablon: mavi yere çiz, pembe yerler kapanır." : "Template: draw on the blue part; the pink parts are covered."} className="h-full w-full" />
        )}
      </div>
      <button type="button" onClick={() => save(1)} className="btn btn-primary press mt-3 min-h-[46px] w-full">
        {tr ? "Şablonu indir" : "Get the template"}
      </button>
      <button type="button" onClick={() => save(2)} className="tap mt-1 min-h-[44px] w-full rounded-xl text-[14.5px] font-semibold text-co hover:bg-soft">
        {tr ? "2 kat büyük indir" : "Get it 2 times bigger"}
      </button>
    </div>
  );
}

function Tabs({ kind, onPick, lang, label }: { kind: ItemKind; onPick: (k: ItemKind) => void; lang: Lang; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid max-w-[420px] grid-cols-3 gap-1 rounded-2xl bg-soft p-1">
      {ORDER.map((k) => (
        <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => onPick(k)} className={`tap min-h-[44px] rounded-xl text-[15px] font-semibold ${kind === k ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute hover:text-ink"}`}>
          {NAMES[k][lang]}
        </button>
      ))}
    </div>
  );
}

/** How a design looks in The Dock, on the light and on the dark theme. */
function Tried({ item, tr }: { item: MarketItem; tr: boolean }) {
  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      {DOCK_THEMES.map((t) => (
        <div key={t.id} className="overflow-hidden rounded-[22px] p-4 ring-1 ring-line" style={{ ...themeVars(t), background: `rgb(${t.colours.rail})`, color: `rgb(${t.colours.ink})` } as CSSProperties}>
          <p className="mb-3 text-[14px] font-semibold text-mute">{t.dark ? (tr ? "Koyu görünüm" : "Dark") : tr ? "Açık görünüm" : "Light"}</p>
          <div className="mx-auto max-w-[320px] overflow-hidden rounded-[22px] bg-paper ring-1 ring-line">
            <ProfileFace m={MEMBER} roles={[{ id: 1, name: "Member", color: "#2b43d8" }]} look={{ [item.kind]: item }} />
          </div>
          {item.kind === "frame" && (
            <div className="mt-4 flex items-start gap-3 px-1">
              <Framed item={item} size={38}>
                <Face m={MEMBER} size={38} />
              </Framed>
              <p className="text-[15px] leading-snug">
                <strong className="block">Mimo</strong>
                {tr ? "Sohbette böyle küçük durur." : "This is how small it is in the chat."}
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Check({ lang }: { lang: Lang }) {
  const tr = lang === "tr";
  const [kind, setKind] = useState<ItemKind>("frame");
  const [d, setD] = useState<Design | null>(null);
  const [bad, setBad] = useState(false);
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState<string | null>(null);
  /** null: nothing is being made. Otherwise how much is done, 0 to 1. */
  const [busy, setBusy] = useState<number | null>(null);
  const [big, setBig] = useState(false);
  /** A video that can become a GIF. */
  const [clip, setClip] = useState<string | null>(null);
  /** Is the picture a sheet with the steps of a movement? */
  const [sheet, setSheet] = useState<"yes" | "maybe" | "no">("no");
  const turn = useRef(0);
  const url = d?.url;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  useEffect(() => () => void (clip && URL.revokeObjectURL(clip)), [clip]);
  useEffect(() => {
    let on = true;
    setSheet("no");
    if (d) void import("@/lib/designMove").then((m) => m.sheetOf(kind, d)).then((s) => on && setSheet(s), () => {});
    return () => {
      on = false;
    };
  }, [kind, d]);
  async function pick(f: File | undefined) {
    if (!f) return;
    const now = ++turn.current;
    setBig(false);
    if (f.type.startsWith("video/")) {
      setBad(false);
      setD(null);
      setReady(null);
      setClip(URL.createObjectURL(f));
      return;
    }
    setClip(null);
    const next = await readDesign(f);
    if (now !== turn.current) return void (next && URL.revokeObjectURL(next.url));
    setBad(!next);
    setD(next);
    setReady(null);
    if (next?.light !== undefined) setDark(next.light < 0.45);
  }
  async function fit() {
    if (!d || busy !== null) return;
    setBusy(0);
    const file = await fitDesign(kind, d).catch(() => null);
    setBusy(null);
    if (!file) return setBad(true);
    await pick(file);
    setReady(file.name);
  }
  /** A GIF from the video or from the steps on the sheet. */
  async function move() {
    const from = clip ?? d;
    if (!from || busy !== null) return;
    setBusy(0);
    setBig(false);
    let wrong = false;
    const file = await import("@/lib/designMove").then((m) => m.moveDesign(kind, from, setBusy)).catch(() => ((wrong = true), null));
    setBusy(null);
    if (wrong) return setBad(true);
    if (!file) return setBig(true);
    await pick(file);
    setReady(file.name);
  }
  const notes = d ? checkDesign(kind, d) : [];
  const off = d !== null && (notes.length > 0 || d.w !== SPEC[kind].w || d.h !== SPEC[kind].h);
  const stop = notes.some((n) => n.bad);
  return (
    <>
      <div className="mt-4">
        <Tabs
          kind={kind}
          onPick={(k) => {
            setKind(k);
            setReady(null);
            setBig(false);
          }}
          lang={lang}
          label={tr ? "Ne yaptın?" : "What did you make?"}
        />
      </div>
      <label className="press mt-4 flex min-h-[92px] cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-co/40 bg-co/[0.05] px-5 py-4 focus-within:border-co hover:border-co">
        <Icon name="palette" size={26} className="shrink-0 text-co" />
        <span className="min-w-0">
          <span className="block text-[16.5px] font-semibold">{d || clip ? (tr ? "Başka bir dosya seç" : "Choose another file") : tr ? "Resmini ya da videonu seç" : "Choose your picture or video"}</span>
          <span className="block text-[14.5px] text-mute">{tr ? "Dosya cihazında kalır, bize gelmez." : "It stays on your device. It isn’t sent to us."}</span>
        </span>
        <input type="file" accept={[...Object.keys(TYPES), "video/mp4", "video/webm", "video/quicktime"].join(",")} className="sr-only" onChange={(e) => void pick(e.target.files?.[0]).then(() => {}, () => setBad(true))} />
      </label>
      <div role="status">
        {bad && <p className="mt-4 rounded-xl bg-badbg px-4 py-3 text-[15.5px] text-bad">{tr ? "Bu dosya açılmadı. PNG, WebP, GIF veya JPG resim ya da MP4 video dene." : "This file can’t be opened. Try a PNG, WebP, GIF or JPG picture, or an MP4 video."}</p>}
        {big && <p className="mt-4 rounded-xl bg-badbg px-4 py-3 text-[15.5px] text-bad">{tr ? "GIF 2 MB’tan büyük kaldı. Daha kısa ya da daha sakin bir video dene." : "The GIF stays bigger than 2 MB. Try a shorter or calmer video."}</p>}
        {d && sheet !== "yes" && (
          <div className={`mt-4 rounded-2xl px-4 py-3 ${stop ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}>
            <p className="text-[16px] font-bold">{stop ? (tr ? "Bunu düzeltmen gerek" : "Something to fix") : tr ? "Ölçüler tamam, gönderebilirsin" : "It fits. You can send it"}</p>
            <p className="mt-0.5 text-[14.5px] tabular-nums">
              {d.w} × {d.h} · {d.bytes < 1024 * 1024 ? `${Math.max(1, Math.round(d.bytes / 1024))} KB` : `${(d.bytes / 1024 / 1024).toFixed(1)} MB`}
            </p>
            {notes.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-snug">
                {notes.map((n) => (
                  <li key={n.en}>{n[lang]}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {/* A moving GIF would stop, so it stays as it is. */}
      {(clip || (d && sheet === "yes")) && (
        <div className="mt-4 flex flex-col gap-4 rounded-2xl bg-soft p-4 sm:flex-row sm:items-center">
          {clip && <video src={clip} muted loop autoPlay playsInline aria-label={tr ? "Seçtiğin video" : "Your video"} className="max-h-[180px] rounded-xl bg-ink/10 sm:max-w-[220px]" />}
          <div className="min-w-0 flex-1">
            <p className="text-[15.5px] leading-snug">
              {clip
                ? tr
                  ? "Videonun ilk 5 saniyesini doğru ölçüde, kendi kendine dönen bir GIF yaparız."
                  : "We make a GIF of the right size from its first 5 seconds. It repeats by itself."
                : tr
                  ? "Bu, adım adım bir hareket. Kareleri üst üste oturtup GIF yaparız."
                  : "These are the steps of a movement. We put them on top of each other and make a GIF."}
            </p>
            <button type="button" onClick={() => void move()} disabled={busy !== null} className="btn btn-primary press mt-3">
              {busy !== null ? `${tr ? "Hazırlanıyor" : "Working"}… ${Math.round(busy * 100)}%` : clip ? (tr ? "GIF’e çevir" : "Turn it into a GIF") : tr ? "Karelerden GIF yap" : "Make a GIF from the steps"}
            </button>
          </div>
        </div>
      )}
      {d && off && !ready && sheet !== "yes" && d.type !== "image/gif" && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-soft p-4 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 text-[15px] leading-snug">
            {kind === "frame"
              ? tr
                ? "Ortası ya da dışı pembe veya beyaz mı? Sorun değil. Resmi biz hazırlarız: ölçüye göre küçültür, o yerleri silip şeffaf yaparız."
                : "Is the middle or the outside pink or white? That’s fine. We finish it: we make it the right size, and take those parts out until they are clear."
              : tr
                ? "Resmi biz hazırlayabiliriz: ortasından tam ölçüye göre keseriz."
                : "We can finish it: we cut the right shape out of its middle."}
          </p>
          <button type="button" onClick={() => void fit()} disabled={busy !== null} className="btn btn-primary press shrink-0">
            {busy !== null ? (tr ? "Bir saniye…" : "One moment…") : tr ? "Hazır hale getir" : "Make it fit"}
          </button>
        </div>
      )}
      {/* The shape of a sheet, but the steps are not alike: they say what it is. */}
      {d && !ready && sheet === "maybe" && (
        <button type="button" onClick={() => setSheet("yes")} className="tap mt-2 min-h-[44px] rounded-xl px-2 text-[15px] font-semibold text-co hover:underline">
          {tr ? "Bu resimde hareketin adımları var" : "This picture has the steps of a movement"}
        </button>
      )}
      {d && ready && (
        <a href={d.url} download={ready} className="btn btn-primary press mt-4 w-full sm:w-auto">
          <Icon name="download" size={18} /> {tr ? "Hazır dosyayı indir" : "Save the finished file"}
        </a>
      )}
      {d && kind === "card" && (
        <label className="mt-4 flex min-h-[44px] cursor-pointer items-center gap-3 text-[15.5px]">
          <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--co))]" />
          {tr ? "Resmim koyu, yazılar beyaz olsun" : "My picture is dark: make the words white"}
        </label>
      )}
      {d && sheet !== "yes" && <Tried tr={tr} item={{ id: "design", kind, name: "", price: 0, image: d.url, dark, on_sale: true }} />}
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-11">
      <h2 id={id} className={H2}>
        {title}
      </h2>
      {children}
    </section>
  );
}
const List = ({ items }: { items: string[] }) => (
  <ul className="mt-3 max-w-[64ch] list-disc space-y-2 pl-5 text-[16px] leading-7 marker:text-co">
    {items.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);

/** Everything a member needs to make something for the Market. The numbers come from lib/designSpec.ts. */
export function DesignGuide() {
  const [lang, setLang] = useState<Lang>("tr");
  const [kind, setKind] = useState<ItemKind>("frame");
  const tr = lang === "tr";
  const a = about(kind, tr);
  const { w, h } = SPEC[kind];
  const toc: [string, string][] = tr
    ? [["sizes", "Ölçüler ve şablonlar"], ["ai", "Yapay zekâ ile yap"], ["check", "Tasarımını dene"], ["rules", "Kurallar"], ["send", "Nasıl gönderirim?"], ["later", "Ölçüler değişirse"]]
    : [["sizes", "Sizes and templates"], ["ai", "Make it with AI"], ["check", "Try your design"], ["rules", "Rules"], ["send", "How to send it"], ["later", "If the sizes change"]];
  const title = Object.fromEntries(toc);
  return (
    <PondPage title={<span lang={lang}>{tr ? "Market için tasarla" : "Design for the Market"}</span>} longTitle note={tr ? "Çerçeve, kart ve banner" : "Frames, cards and banners"} spot={SCREEN} back={{ href: "/announcements", label: "The Dock" }} max={860}>
      <article lang={lang}>
        <div role="group" aria-label="Dil / Language" className="inline-grid grid-cols-2 gap-1 rounded-2xl bg-soft p-1">
          {(["tr", "en"] as const).map((l) => (
            <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)} className={`tap min-h-[42px] rounded-xl px-5 text-[15px] font-semibold ${lang === l ? "bg-paper text-ink shadow-[0_1px_3px_rgb(var(--ink)/0.12)]" : "text-mute"}`}>
              {l === "tr" ? "Türkçe" : "English"}
            </button>
          ))}
        </div>
        <p className="mt-6 max-w-[60ch] text-[18px] leading-relaxed">
          {tr ? "Kendi tasarımını yap, beğenirsek The Dock’un Market’inde yerini alsın. İster şablonun üstüne çiz, ister hazır promptla yapay zekâya yaptır. Sonra burada dene ve gönder." : "Make your own design. If we like it, it goes into the Market of The Dock. Draw on the template, or use a prompt and make it with an AI. Then try it here and send it."}
        </p>
        <nav aria-label={tr ? "İçindekiler" : "On this page"} className="mt-6 border-y border-line py-3">
          <ul className="gap-8 text-[15px] sm:columns-2">
            {toc.map(([id, t]) => (
              <li key={id} className="break-inside-avoid">
                <a href={`#${id}`} className="tap inline-flex min-h-[40px] items-center hover:text-co">
                  {t}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <Section id="sizes" title={title.sizes}>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[15.5px]">
              <thead className="text-[14px] text-mute">
                <tr>
                  <th className="py-2 pr-3 font-semibold">{tr ? "Ne?" : "What?"}</th>
                  <th className="py-2 pr-3 font-semibold">{tr ? "Ölçü (piksel)" : "Size (pixels)"}</th>
                  <th className="py-2 font-semibold">{tr ? "En fazla" : "At most"}</th>
                </tr>
              </thead>
              <tbody>
                {ORDER.map((k) => (
                  <tr key={k} className="border-t border-line">
                    <th className="py-2.5 pr-3 font-semibold">{NAMES[k][lang]}</th>
                    <td className="whitespace-nowrap py-2.5 pr-3 tabular-nums">
                      {SPEC[k].w} × {SPEC[k].h}
                    </td>
                    <td className="whitespace-nowrap py-2.5">2 MB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6">
            <Tabs kind={kind} onPick={setKind} lang={lang} label={tr ? "Ne çizeceksin?" : "What will you make?"} />
          </div>
          <div className={`mt-5 grid items-start gap-6 ${kind === "banner" ? "" : "sm:grid-cols-[260px_1fr]"}`}>
            <div className={kind === "banner" ? "max-w-[560px]" : "mx-auto w-full max-w-[260px]"}>
              <Template key={kind} kind={kind} tr={tr} />
            </div>
            <div>
              <h3 className="font-show text-[20px] font-bold leading-tight">
                {NAMES[kind][lang]}: {w} × {h}
              </h3>
              <p className="mt-1.5 text-[16px] leading-7">{a.what}</p>
              <p className="text-[16px] leading-7 text-mute">{a.file}</p>
              <List items={a.points} />
            </div>
          </div>
          <p className="mt-5 max-w-[64ch] rounded-2xl bg-soft px-4 py-3 text-[15px] leading-relaxed">
            {tr
              ? "Şablonda mavi yere çizersin; pembe yerler kapanır, kesikli çizgi sınırı gösterir. Şablonu çizim programında en alta ayrı bir katman olarak koy ve kaydetmeden önce gizle."
              : "On the template, draw on the blue part. The pink parts are covered, and the dashed line shows the limit. Put the template on its own layer at the bottom, and hide it before you save."}
          </p>
        </Section>

        <Section id="ai" title={title.ai}>
          <AiPart kind={kind} tr={tr} tabs={<Tabs kind={kind} onPick={setKind} lang={lang} label={tr ? "Ne yapacaksın?" : "What will you make?"} />} />
        </Section>

        <Section id="check" title={title.check}>
          <p className="mt-2 max-w-[60ch] text-[16px] leading-7">{tr ? "Resmini seç; ölçülere bakalım ve The Dock’ta nasıl durduğunu gösterelim." : "Choose your picture. We check the sizes and show how it looks in The Dock."}</p>
          <Check lang={lang} />
        </Section>

        <Section id="rules" title={title.rules}>
          <List
            items={
              tr
                ? [
                    "Kendin çiz ya da kendi fikrinle yapay zekâya yaptır. Oyunlardan, filmlerden, çizgi filmlerden veya başkasından alınmış resim ve logo olmaz.",
                    "Yapay zekâ kullandıysan bize yaz. Prompta bir sanatçının, oyunun ya da karakterin adını koyma.",
                    "Gerçek insanların fotoğrafı ya da çizimi olmaz.",
                    "Herkese uygun olsun: kötü söz, çıplaklık, kan ve nefret yok.",
                    "Hızlı yanıp sönen GIF yapma; bazı insanlara zarar verebilir.",
                    "Yazı koymamaya çalış. Küçük ekranda okunmaz.",
                    "Bize göndererek MIMO’da kullanmamıza izin verirsin. Çizim yine senin.",
                    "Fiyatı ve neyin Market’e gireceğini geliştirici seçer. Mimos gerçek para değildir; satıştan ödeme yapılmaz.",
                  ]
                : [
                    "Draw it yourself, or make it with an AI from your own idea. No pictures or logos from games, films, cartoons or other people.",
                    "Tell us if you used an AI. Don’t put the name of an artist, a game or a character in the prompt.",
                    "No photos or drawings of real people.",
                    "It must be fine for everyone: no bad words, no naked people, no blood and no hate.",
                    "Don’t make a GIF that flashes fast. It can hurt some people.",
                    "Try not to use words in it. Nobody can read them on a small screen.",
                    "When you send it, you let us use it in MIMO. The drawing is still yours.",
                    "The developer chooses the price and what goes into the Market. Mimos aren’t real money, and we don’t pay for sales.",
                  ]
            }
          />
        </Section>

        <Section id="send" title={title.send}>
          <ol className="mt-3 max-w-[64ch] list-decimal space-y-2 pl-5 text-[16px] leading-7 marker:font-semibold marker:text-co">
            {(tr
              ? [
                  "Resmini yukarıda dene. Yeşil kutuyu görmelisin.",
                  "Dosyayı Google Drive gibi bir yere koy ve “bağlantıya sahip herkes görebilir” seç. Orada hesap adın görünebilir.",
                  "WhatsApp gibi uygulamalardan fotoğraf olarak gönderme: resmi küçültür ve şeffaf yeri bozar.",
                  "Aşağıdaki düğmeye bas. Mektup hazır gelir; boşlukları doldur, bağlantıyı yapıştır ve gönder.",
                ]
              : [
                  "Try your picture above. You should see the green box.",
                  "Put the file in a place like Google Drive and choose “Anyone with the link”. People may see your account name there.",
                  "Don’t send it as a photo in apps like WhatsApp: they make it smaller and break the clear parts.",
                  "Press the button below. The letter is already begun: fill in the rest, paste your link and send it.",
                ]
            ).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
          <Link href="/feedback?kind=idea&about=design&from=/design" className="btn btn-primary press mt-5 min-h-[50px] px-6">
            <Icon name="send" size={18} /> {tr ? "Tasarımımı gönder" : "Send my design"}
          </Link>
        </Section>

        <Section id="later" title={title.later}>
          <List
            items={
              tr
                ? [
                    "Kart ekranda büyür ya da küçülürse senin bir şey yapman gerekmez. Resmin de onunla büyür ve küçülür.",
                    "Bir şeyin şekli değişirse yeni ölçüler ve yeni şablon bu sayfaya gelir, sürüm numarası bir artar. Değişiklik aşağıya yazılır.",
                    "Market’teki eski tasarımlar kalır. Alanlar kullanmaya devam eder; yeni ölçü yalnızca yeni tasarımlar içindir.",
                    "Katmanlı asıl dosyanı sakla ve mümkünse 2 kat büyük çalış. Böylece yeni bir ölçüye kolayca geçersin.",
                    `Başlamadan önce bu sayfaya bak: şablonun adındaki sürüm (v${SPEC.version} gibi) buradakiyle aynı olmalı.`,
                  ]
                : [
                    "If the card gets bigger or smaller on the screen, you do nothing. Your picture grows and shrinks with it.",
                    "If the shape of something changes, the new sizes and a new template come to this page, and the version number goes up. The change is written below.",
                    "Old designs stay in the Market, and people can still use them. A new size is only for new designs.",
                    "Keep your own file with all its layers, and work 2 times bigger if you can. Then a new size is easy.",
                    `Look at this page before you begin. The version in the name of your template (like v${SPEC.version}) must be the same as here.`,
                  ]
            }
          />
          <h3 className="mt-6 font-show text-[18px] font-bold">
            {tr ? "Şu anki sürüm" : "Version now"}: {SPEC.version}
          </h3>
          <ul className="mt-2 text-[15.5px] leading-7">
            {[...SPEC.changes].reverse().map((c) => (
              <li key={c.version}>
                <strong className="tabular-nums">v{c.version}</strong> · {new Date(c.date).toLocaleDateString(tr ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} · {c[lang]}
              </li>
            ))}
          </ul>
        </Section>
      </article>
    </PondPage>
  );
}
