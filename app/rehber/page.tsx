import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "MIMO nasıl kullanılır" };

const DAY = [
  { t: "Bugün sayfasını aç.", d: "“Başla”ya bas. Tekrarlar ve o günün yeni kelimeleri tek oturumda gelir." },
  { t: "Oturumu bitir.", d: "Günlük hedef 50 yeni kelime. Hedefe ulaşınca istersen “Yine de devam et” ile sürdürürsün. Tekrarlar ve hızlı tekrar sınırsızdır." },
  { t: "Vaktin varsa hızlı tekrar yap.", d: "En çok zorlandığın kelimelerden 30 soruluk bir tur." },
];

const PARTS: { id: string; t: string; d: string[]; href?: string; link?: string }[] = [
  {
    id: "paketler",
    t: "Paketler",
    d: [
      "Kelimeler Oxford 3000 listesinden gelir ve A1, A2, B1, B2 düzeylerinde yaklaşık 100'er kelimelik bölümlere ayrılır.",
      "Bir pakete “Göz at” ile bakarsın, kelimelerini görürsün, beğenirsen eklersin. Kapattığın paketten yeni kelime gelmez, tekrarları sürer.",
    ],
    href: "/packs",
    link: "Paketlere git",
  },
  {
    id: "tarama",
    t: "Tarama",
    d: [
      "Her yeni pakette kelimeleri tek tek sorarız: Biliyorum, Emin değilim ya da Bilmiyorum. Dürüst cevap ver; bu cevaplar neyi öğreteceğimizi belirler.",
      "Biliyorum dediğin kelime öğretilmez, sadece kontrol edilir. Emin değilim dediklerin önce öğretilir. Bilmiyorum dediklerin sırası gelince baştan öğretilir.",
    ],
  },
  {
    id: "kontrol",
    t: "Kontrol soruları",
    d: [
      "Bir kelimeyi bir kez doğru cevaplamak, onu bildiğin anlamına gelmez. “Biliyorum” dediğin kelime 10 dakika, 1 gün, 3 gün ve 7 gün sonra kısa bir anlam sorusuyla kontrol edilir.",
      "Dördünü de doğru cevaplarsan kelime “Biliniyor” olur. Bir tanesini yanlış cevaplarsan kelime öğrenme listesine geçer.",
    ],
  },
  {
    id: "ogrenme",
    t: "Öğrenme ve tekrar",
    d: [
      "Yeni bir kelime önce bir tanıtım kartıyla gelir: anlamı ve örnek cümleleriyle. Sonra onu farklı yönlerden sorarız: anlamını tanıma, yazma, cümlede tamamlama ve dinleyip anlama.",
      "Tekrarlar, kelimeyi unutmak üzereyken gelir. İyi bildiğin kelimeler seyrekleşir, zorlandıkların daha sık çıkar.",
    ],
  },
  {
    id: "hizli-tekrar",
    t: "Hızlı tekrar",
    d: [
      "Tanıtım kartı olmadan, daha önce gördüğün kelimelerden bir soru turu. En çok zorlandığın kelimeler önce gelir, yetmezse diğer gördüğün kelimelerle tamamlanır.",
      "Turun sonunda istersen tek bir paketi ve soru sayısını (20, 30 ya da 50) seçebilirsin. Seçimin bu cihazda hatırlanır.",
    ],
  },
  {
    id: "pratik",
    t: "Pratik",
    d: [
      "Okuma pasajında eksik harfleri tamamlarsın, dinleme cümlesinde duyduğunu yazarsın. Pasajlar Oxford 3000 kelimeleriyle yazılır.",
      "Pratik bölümü kapalıysa, açılana kadar örnek pasajları deneyebilirsin.",
    ],
    href: "/practice",
    link: "Pratiğe git",
  },
  {
    id: "ilerleme",
    t: "İlerleme",
    d: [
      "Her kelimenin dört durumu vardır: Yeni, Öğreniliyor, Tekrar bekliyor ve Biliniyor. İlerleme sayfası kaç kelimenin hangi durumda olduğunu, kaç gün üst üste çalıştığını ve paketlerindeki ilerlemeni gösterir.",
    ],
    href: "/progress",
    link: "İlerlemeye git",
  },
];

const TOC = [{ id: "her-gun", t: "Her gün" }, ...PARTS.map(({ id, t }) => ({ id, t })), { id: "hesap", t: "Hesap" }];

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
      <header className="border-b border-line pb-6">
        <p className="text-[14px] text-mute">Rehber</p>
        <h1 className="headword mt-1 text-[34px] leading-tight md:text-[40px]">MIMO nasıl kullanılır?</h1>
        <p className={p}>
          MIMO, Oxford 3000 kelimelerini Türkçe anlamlarıyla öğretir. Bildiklerini atlar, bilmediklerini unutmayacağın aralıklarla tekrar ettirir.
        </p>
      </header>

      <nav aria-labelledby="icindekiler" className="border-b border-line py-6">
        <h2 id="icindekiler" className="text-[14px] font-semibold text-mute">
          Bu sayfada
        </h2>
        <ol className="mt-2 columns-1 gap-8 text-[15px] sm:columns-2">
          {TOC.map((s, i) => (
            <li key={s.id} className="break-inside-avoid">
              <a href={`#${s.id}`} className="tap inline-flex min-h-[36px] items-center gap-2 text-ink hover:text-co">
                <span className="w-5 tabular-nums text-mute">{i + 1}.</span>
                {s.t}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <section className="border-b border-line py-8">
        <Heading id="her-gun">Her gün</Heading>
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
              <Link href={s.href} className="font-semibold text-co underline decoration-co/30 underline-offset-4 hover:decoration-co">
                {s.link}
              </Link>
            </p>
          )}
        </section>
      ))}

      <section className="py-8">
        <Heading id="hesap">Hesap</Heading>
        <p className="mt-3 text-[16px] font-semibold">Hesap açmak şart mı?</p>
        <p className="mt-1 text-[16px] leading-7">
          Hayır. İlerlemen bu cihazda saklanır. Giriş yaparsan diğer cihazlarına da gelir. Günlük yeni kelime sayısını{" "}
          <Link href="/settings" className="font-semibold text-co underline decoration-co/30 underline-offset-4 hover:decoration-co">
            Ayarlar
          </Link>
          &apos;dan değiştirebilirsin.
        </p>
      </section>
    </article>
  );
}
