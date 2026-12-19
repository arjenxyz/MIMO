/** Türkiye's national days that MIMO marks: celebration days and days of remembrance. */

export type DayKind = "celebrate" | "remember";
export type Emblem = "flag" | "sparkle" | "pencil" | "carnation";

export type SpecialDay = {
  id: string;
  month: number; // 1-12
  day: number;
  kind: DayKind;
  /** The year the day goes back to; gives "103 years". */
  since?: number;
  /** The day's official Turkish name. */
  name: string;
  /** What the top bar says instead of "mimo". Short enough for a phone. */
  bar: string;
  /** The small handwritten line over the title. */
  kicker: string;
  /** The title; the part in `mark` gets MIMO's squiggle. */
  title: string;
  mark: string;
  /** Easy English (A1-A2). "{years}" becomes the number of years. */
  text: string;
  /** The same day in Turkish, one short line under the English. */
  tr: string;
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
    bar: "Happy New Year",
    kicker: "hello, new year!",
    title: "Happy New Year!",
    mark: "New Year",
    text: "A new year, new words. A little every day makes a lot.",
    tr: "Yeni yılın kutlu olsun!",
    button: "Thank you!",
    emblem: "sparkle",
  },
  {
    id: "12-mart",
    month: 3,
    day: 12,
    kind: "remember",
    since: 1921,
    name: "İstiklal Marşı'nın Kabulü ve Mehmet Akif Ersoy'u Anma Günü",
    bar: "12 March",
    kicker: "today we remember",
    title: "Our National Anthem",
    mark: "Anthem",
    text: "On 12 March 1921, Türkiye’s parliament chose the İstiklal Marşı as the national anthem. Mehmet Akif Ersoy wrote it.",
    tr: "İstiklal Marşı'nın kabulü ve Mehmet Akif Ersoy'u anma günü.",
    button: "With respect",
    emblem: "flag",
  },
  {
    id: "18-mart",
    month: 3,
    day: 18,
    kind: "remember",
    since: 1915,
    name: "18 Mart Şehitleri Anma Günü ve Çanakkale Deniz Zaferi",
    bar: "18 March",
    kicker: "today we remember",
    title: "Çanakkale, 1915",
    mark: "Çanakkale",
    text: "On 18 March 1915, enemy ships tried to pass Çanakkale, but they could not. Today we remember all the people who died for this country.",
    tr: "18 Mart Şehitleri Anma Günü ve Çanakkale Deniz Zaferi.",
    button: "With respect",
    emblem: "flag",
  },
  {
    id: "23-nisan",
    month: 4,
    day: 23,
    kind: "celebrate",
    since: 1920,
    name: "Ulusal Egemenlik ve Çocuk Bayramı",
    bar: "23 April",
    kicker: "happy children’s day",
    title: "Happy 23 April!",
    mark: "23 April",
    text: "Türkiye’s parliament opened on 23 April 1920. Atatürk gave this day to all the children of the world.",
    tr: "Ulusal Egemenlik ve Çocuk Bayramı kutlu olsun!",
    button: "Hooray!",
    emblem: "flag",
  },
  {
    id: "1-mayis",
    month: 5,
    day: 1,
    kind: "celebrate",
    name: "Emek ve Dayanışma Günü",
    bar: "1 May",
    kicker: "a day for workers",
    title: "Happy Labour Day!",
    mark: "Labour Day",
    text: "Today is a day for all workers. Thank you for your hard work!",
    tr: "Emek ve Dayanışma Günü kutlu olsun!",
    button: "Thank you!",
    emblem: "carnation",
  },
  {
    id: "19-mayis",
    month: 5,
    day: 19,
    kind: "celebrate",
    since: 1919,
    name: "Atatürk'ü Anma, Gençlik ve Spor Bayramı",
    bar: "19 May",
    kicker: "a day for young people",
    title: "Happy 19 May!",
    mark: "19 May",
    text: "On 19 May 1919, Atatürk arrived in Samsun, and the fight for freedom started. This day is a gift to young people.",
    tr: "Atatürk'ü Anma, Gençlik ve Spor Bayramı kutlu olsun!",
    button: "Thank you!",
    emblem: "flag",
  },
  {
    id: "15-temmuz",
    month: 7,
    day: 15,
    kind: "remember",
    since: 2016,
    name: "Demokrasi ve Milli Birlik Günü",
    bar: "15 July",
    kicker: "today we remember",
    title: "Democracy and National Unity Day",
    mark: "Unity",
    text: "On the night of 15 July 2016, people stood together for democracy. Today we remember the people who died.",
    tr: "Demokrasi ve Milli Birlik Günü.",
    button: "With respect",
    emblem: "flag",
  },
  {
    id: "30-agustos",
    month: 8,
    day: 30,
    kind: "celebrate",
    since: 1922,
    name: "Zafer Bayramı",
    bar: "Victory Day",
    kicker: "happy victory day",
    title: "Victory Day",
    mark: "Victory",
    text: "On 30 August 1922, the army won a big battle near Dumlupınar. It was a great day for the country.",
    tr: "Zafer Bayramı kutlu olsun!",
    button: "Thank you!",
    emblem: "flag",
  },
  {
    id: "29-ekim",
    month: 10,
    day: 29,
    kind: "celebrate",
    since: 1923,
    name: "Cumhuriyet Bayramı",
    bar: "29 October",
    kicker: "happy republic day",
    title: "Happy Republic Day!",
    mark: "Republic",
    text: "On 29 October 1923, Türkiye became a republic. Today it is {years} years old!",
    tr: "Cumhuriyet Bayramımız kutlu olsun!",
    button: "Thank you!",
    emblem: "flag",
  },
  {
    id: "10-kasim",
    month: 11,
    day: 10,
    kind: "remember",
    since: 1938,
    name: "Atatürk'ü Anma Günü",
    bar: "10 November",
    kicker: "today we remember",
    title: "We remember Atatürk",
    mark: "Atatürk",
    text: "Mustafa Kemal Atatürk, the founder of the Republic, died on 10 November 1938. At 09:05, Türkiye stops for one minute.",
    tr: "Gazi Mustafa Kemal Atatürk'ü saygı, sevgi ve özlemle anıyoruz.",
    button: "With respect",
    emblem: "flag",
  },
  {
    id: "24-kasim",
    month: 11,
    day: 24,
    kind: "celebrate",
    name: "Öğretmenler Günü",
    bar: "Teachers’ Day",
    kicker: "thank you, teachers",
    title: "Happy Teachers’ Day!",
    mark: "Teachers’",
    text: "Today we say thank you to all teachers. Every word you know, someone taught you!",
    tr: "Öğretmenler Günü kutlu olsun!",
    button: "Thank you!",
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

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const dateLabel = (d: SpecialDay) => `${d.day} ${MONTHS[d.month - 1]}`;
export const dateLabelTr = (d: SpecialDay) => `${d.day} ${AYLAR[d.month - 1]}`;
export const dayText = (d: SpecialDay, years: number | null) => d.text.replace("{years}", String(years ?? ""));

/** 10 Kasım, 09.05: the minute Türkiye stops. True for that one minute in Türkiye's time. */
export function isNineOFive(t: { month: number; day: number; hour: number; minute: number }): boolean {
  return t.month === 11 && t.day === 10 && t.hour === 9 && t.minute === 5;
}
