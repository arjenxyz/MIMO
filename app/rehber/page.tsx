import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "MIMO nasıl kullanılır" };

const DAY = [
  { t: "Bugün sayfasını aç", d: "“Başla”ya bas. Tekrarlar ve o günün yeni kelimeleri tek oturumda gelir." },
  { t: "Oturumu bitir", d: "Günde 10 yeni kelime yaklaşık 12 dakika sürer. Kısa ama her gün çalışmak en iyisidir." },
  { t: "Vaktin varsa hızlı tekrar yap", d: "En çok zorlandığın kelimelerden 15 soruluk kısa bir tur." },
];

const PARTS: { t: string; d: string[]; href?: string; link?: string }[] = [
  {
    t: "Paketler",
    d: [
      "Kelimeler Oxford 3000 listesinden gelir ve A1, A2, B1, B2 düzeylerinde yaklaşık 100'er kelimelik bölümlere ayrılır.",
      "Bir pakete “Göz at” ile bakarsın, kelimelerini görürsün, beğenirsen eklersin. Kapattığın paketten yeni kelime gelmez, tekrarları sürer.",
    ],
    href: "/packs",
    link: "Paketlere git",
  },
  {
    t: "Tarama: Biliyorum, Emin değilim, Bilmiyorum",
    d: [
      "Her yeni pakette kelimeleri tek tek sorarız. Dürüst cevap ver; bu cevaplar neyi öğreteceğimizi belirler.",
      "Biliyorum dediğin kelime öğretilmez, sadece kontrol edilir. Emin değilim dediklerin önce öğretilir. Bilmiyorum dediklerin sırası gelince baştan öğretilir.",
    ],
  },
  {
    t: "Kontrol soruları",
    d: [
      "Bir kelimeyi bir kez doğru cevaplamak, onu bildiğin anlamına gelmez. “Biliyorum” dediğin kelime 10 dakika, 1 gün, 3 gün ve 7 gün sonra kısa bir anlam sorusuyla kontrol edilir.",
      "Dördünü de doğru cevaplarsan kelime “Biliniyor” olur. Bir tanesini yanlış cevaplarsan kelime öğrenme listesine geçer.",
    ],
  },
  {
    t: "Öğrenme ve tekrar",
    d: [
      "Yeni bir kelime önce bir tanıtım kartıyla gelir: anlamı ve örnek cümleleriyle. Sonra onu farklı yönlerden sorarız: anlamını tanıma, yazma, cümlede tamamlama ve dinleyip anlama.",
      "Tekrarlar, kelimeyi unutmak üzereyken gelir. İyi bildiğin kelimeler seyrekleşir, zorlandıkların daha sık çıkar.",
    ],
  },
  {
    t: "Hızlı tekrar",
    d: ["Tanıtım kartı olmadan, daha önce gördüğün kelimelerden kısa bir soru turu. Turun sonunda istersen tek bir paketi seçebilirsin."],
  },
  {
    t: "Pratik",
    d: [
      "Okuma pasajında eksik harfleri tamamlarsın, dinleme cümlesinde duyduğunu yazarsın. Pasajlar Oxford 3000 kelimeleriyle yazılır.",
      "Pratik bölümü kapalıysa, açılana kadar örnek pasajları deneyebilirsin.",
    ],
    href: "/practice",
    link: "Pratiğe git",
  },
  {
    t: "İlerleme",
    d: [
      "Her kelimenin dört durumu vardır: Yeni, Öğreniliyor, Tekrar bekliyor ve Biliniyor. İlerleme sayfası kaç kelimenin hangi durumda olduğunu, kaç gün üst üste çalıştığını ve paketlerindeki ilerlemeni gösterir.",
    ],
    href: "/progress",
    link: "İlerlemeye git",
  },
];

export default function GuidePage() {
  return (
    <div className="mx-auto flex max-w-[620px] flex-col gap-8 pop">
      <header>
        <p className="label">Rehber</p>
        <h1 className="headword mt-1 text-[34px] leading-tight">MIMO nasıl kullanılır?</h1>
        <p className="mt-2 text-[16px] text-mute">
          MIMO, Oxford 3000 kelimelerini Türkçe anlamlarıyla öğretir. Bildiklerini atlar, bilmediklerini unutmayacağın aralıklarla tekrar ettirir.
        </p>
      </header>

      <section aria-labelledby="gun">
        <h2 id="gun" className="text-[20px] font-bold">Her gün</h2>
        <ol className="stagger mt-3 grid gap-2">
          {DAY.map((s, i) => (
            <li key={s.t} className="card flex items-start gap-3 px-4 py-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-co font-bold text-white dark:text-paper">{i + 1}</span>
              <span>
                <span className="block font-semibold">{s.t}</span>
                <span className="block text-[15px] text-mute">{s.d}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="bolumler" className="flex flex-col gap-3">
        <h2 id="bolumler" className="text-[20px] font-bold">Bölümler</h2>
        {PARTS.map((p) => (
          <article key={p.t} className="card px-5 py-4">
            <h3 className="font-semibold">{p.t}</h3>
            {p.d.map((x) => (
              <p key={x} className="mt-1.5 text-[15px] leading-relaxed text-mute">{x}</p>
            ))}
            {p.href && (
              <Link href={p.href} className="tap mt-2 inline-flex min-h-[44px] items-center font-semibold text-co">
                {p.link} <span aria-hidden="true" className="ml-1">→</span>
              </Link>
            )}
          </article>
        ))}
      </section>

      <section className="rounded-2xl bg-soft px-5 py-4">
        <h2 className="font-semibold">Hesap açmak şart mı?</h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-mute">
          Hayır. İlerlemen bu cihazda saklanır. Giriş yaparsan diğer cihazlarına da gelir. Günlük yeni kelime sayısını Ayarlar&apos;dan değiştirebilirsin.
        </p>
      </section>
    </div>
  );
}
