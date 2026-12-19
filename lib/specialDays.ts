/** Türkiye's national days that MIMO marks: celebration days and days of remembrance. */

export type DayKind = "celebrate" | "remember";
export type Emblem = "flag" | "sparkle" | "pencil" | "carnation";

export type SpecialDay = {
  id: string;
  month: number; // 1-12
  day: number;
  kind: DayKind;
  /** The year the day goes back to; gives "103. yıl". */
  since?: number;
  /** The day's full name. */
  name: string;
  /** What the top bar says instead of "mimo". Short enough for a phone. */
  bar: string;
  /** The window's big line. */
  title: string;
  /** One or two sentences. */
  text: string;
  /** What the year line says after the number, e.g. "yıl" or "yıl dönümü". */
  yearLabel?: string;
  button: string;
  emblem: Emblem;
};

export const SPECIAL_DAYS: SpecialDay[] = [
  {
    id: "yilbasi",
    month: 1,
    day: 1,
    kind: "celebrate",
    name: "Yılbaşı",
    bar: "Mutlu yıllar",
    title: "Yeni yılın kutlu olsun!",
    text: "Yeni bir yıl, yeni kelimeler. Her gün biraz, yıl sonunda çok.",
    button: "Teşekkürler",
    emblem: "sparkle",
  },
  {
    id: "12-mart",
    month: 3,
    day: 12,
    kind: "remember",
    since: 1921,
    name: "İstiklal Marşı'nın Kabulü ve Mehmet Akif Ersoy'u Anma Günü",
    bar: "12 Mart",
    title: "İstiklal Marşı'mız",
    text: "İstiklal Marşı, 12 Mart 1921'de Türkiye Büyük Millet Meclisi'nde kabul edildi. Şairi Mehmet Akif Ersoy'u saygıyla anıyoruz.",
    yearLabel: "yıl dönümü",
    button: "Saygıyla",
    emblem: "flag",
  },
  {
    id: "18-mart",
    month: 3,
    day: 18,
    kind: "remember",
    since: 1915,
    name: "18 Mart Şehitleri Anma Günü ve Çanakkale Deniz Zaferi",
    bar: "18 Mart",
    title: "Çanakkale geçilmez",
    text: "18 Mart 1915'te Çanakkale Boğazı'nı geçmek isteyen düşman donanması durduruldu. Bütün şehitlerimizi rahmetle anıyoruz.",
    yearLabel: "yıl dönümü",
    button: "Rahmetle",
    emblem: "flag",
  },
  {
    id: "23-nisan",
    month: 4,
    day: 23,
    kind: "celebrate",
    since: 1920,
    name: "Ulusal Egemenlik ve Çocuk Bayramı",
    bar: "23 Nisan",
    title: "23 Nisan kutlu olsun!",
    text: "Türkiye Büyük Millet Meclisi 23 Nisan 1920'de açıldı. Atatürk bu günü dünya çocuklarına armağan etti.",
    yearLabel: "yıl",
    button: "Kutlu olsun",
    emblem: "flag",
  },
  {
    id: "1-mayis",
    month: 5,
    day: 1,
    kind: "celebrate",
    name: "Emek ve Dayanışma Günü",
    bar: "1 Mayıs",
    title: "Emek ve Dayanışma Günü",
    text: "Emeğiyle hayatı güzelleştiren herkesin günü kutlu olsun.",
    button: "Kutlu olsun",
    emblem: "carnation",
  },
  {
    id: "19-mayis",
    month: 5,
    day: 19,
    kind: "celebrate",
    since: 1919,
    name: "Atatürk'ü Anma, Gençlik ve Spor Bayramı",
    bar: "19 Mayıs",
    title: "19 Mayıs kutlu olsun!",
    text: "Atatürk 19 Mayıs 1919'da Samsun'a çıktı ve Kurtuluş Savaşı başladı. Bu bayram gençlere armağan edildi.",
    yearLabel: "yıl",
    button: "Kutlu olsun",
    emblem: "flag",
  },
  {
    id: "15-temmuz",
    month: 7,
    day: 15,
    kind: "remember",
    since: 2016,
    name: "Demokrasi ve Milli Birlik Günü",
    bar: "15 Temmuz",
    title: "Demokrasi ve Milli Birlik Günü",
    text: "15 Temmuz 2016'daki darbe girişiminde hayatını kaybeden şehitlerimizi rahmetle anıyoruz.",
    yearLabel: "yıl dönümü",
    button: "Rahmetle",
    emblem: "flag",
  },
  {
    id: "30-agustos",
    month: 8,
    day: 30,
    kind: "celebrate",
    since: 1922,
    name: "Zafer Bayramı",
    bar: "Zafer Bayramı",
    title: "Zafer Bayramı kutlu olsun!",
    text: "26 Ağustos'ta başlayan Büyük Taarruz, 30 Ağustos 1922'de Başkomutanlık Meydan Muharebesi'yle zaferle sonuçlandı.",
    yearLabel: "yıl",
    button: "Kutlu olsun",
    emblem: "flag",
  },
  {
    id: "29-ekim",
    month: 10,
    day: 29,
    kind: "celebrate",
    since: 1923,
    name: "Cumhuriyet Bayramı",
    bar: "29 Ekim",
    title: "Cumhuriyet Bayramımız kutlu olsun!",
    text: "Cumhuriyet 29 Ekim 1923'te ilan edildi. Nice yıllara!",
    yearLabel: "yıl",
    button: "Kutlu olsun",
    emblem: "flag",
  },
  {
    id: "10-kasim",
    month: 11,
    day: 10,
    kind: "remember",
    since: 1938,
    name: "Atatürk'ü Anma Günü",
    bar: "10 Kasım",
    title: "Saygıyla anıyoruz",
    text: "Cumhuriyetimizin kurucusu Gazi Mustafa Kemal Atatürk'ü vefatının yıl dönümünde saygı, sevgi ve özlemle anıyoruz.",
    yearLabel: "yıl dönümü",
    button: "Saygıyla",
    emblem: "flag",
  },
  {
    id: "24-kasim",
    month: 11,
    day: 24,
    kind: "celebrate",
    name: "Öğretmenler Günü",
    bar: "Öğretmenler Günü",
    title: "Öğretmenler Günü kutlu olsun!",
    text: "Bize bir harf öğreten herkese teşekkürler. Başöğretmen Atatürk'ü saygıyla anıyor, bütün öğretmenlerimizin gününü kutluyoruz.",
    button: "Kutlu olsun",
    emblem: "pencil",
  },
];

/** Today's date in Türkiye, whatever the device's own time zone. */
export function istanbulDate(now = new Date()): { year: number; month: number; day: number; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

export function specialDayOn(month: number, day: number): SpecialDay | null {
  return SPECIAL_DAYS.find((d) => d.month === month && d.day === day) ?? null;
}

export function specialDayById(id: string): SpecialDay | null {
  return SPECIAL_DAYS.find((d) => d.id === id) ?? null;
}

/** "103." for 29 Ekim 2026; null for days without a starting year. */
export function yearsSince(d: SpecialDay, year: number): number | null {
  return d.since ? year - d.since : null;
}

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const dateLabel = (d: SpecialDay) => `${d.day} ${MONTHS[d.month - 1]}`;

/** 10 Kasım, 09.05: the minute Türkiye stops. True for that minute in Türkiye's time. */
export function isNineOFive(t: { month: number; day: number; hour: number; minute: number }): boolean {
  return t.month === 11 && t.day === 10 && t.hour === 9 && t.minute >= 5 && t.minute < 7;
}
