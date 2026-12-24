/**
 * SPROUT, season 1, episode 1: what is said, what is heard and when.
 * The pictures are in app/announcements/series/stage/scenes.tsx, one for each shot id.
 * All times are in seconds from the start of the shot.
 */
export type Speaker = "MIMO" | "JUSTO" | "HOPO" | "DUKO" | "ODA" | "VELA" | "BRISK" | "";
export type Line = { at: number; to: number; who: Speaker; en: string; tr: string };
export type Sfx = "hop" | "splash" | "rumble" | "glow" | "hit" | "boom" | "whoosh" | "wind" | "heart" | "thunder" | "off";
export type Mood = "sunny" | "tense" | "hero" | "evening" | "dark" | "none";
export type Shot = { id: string; len: number; mood: Mood; lines: Line[]; cues: { at: number; sfx: Sfx }[] };

export const EPISODE = { season: 1, number: 1, show: "SPROUT", title: "The good guard" } as const;

export const SHOTS: readonly Shot[] = [
  {
    id: "morning",
    len: 11,
    mood: "sunny",
    lines: [
      { at: 1.2, to: 3.6, who: "", en: "The pond. A normal morning.", tr: "Gölet. Sıradan bir sabah." },
      { at: 4, to: 6.8, who: "MIMO", en: "Today I fly. I can feel it!", tr: "Bugün uçuyorum. Hissediyorum!" },
      { at: 7.2, to: 10.4, who: "HOPO", en: "You said that yesterday. And the day before.", tr: "Dün de öyle dedin. Önceki gün de." },
    ],
    cues: [{ at: 4, sfx: "hop" }],
  },
  {
    id: "jump",
    len: 10,
    mood: "sunny",
    lines: [
      { at: 0.6, to: 2.4, who: "MIMO", en: "Watch me!", tr: "İzle beni!" },
      { at: 5.4, to: 9.4, who: "DUKO", en: "And… Mimo is in the water. Again. What a film.", tr: "Ve… Mimo suda. Yine. Ne film ama." },
    ],
    cues: [{ at: 2.4, sfx: "hop" }, { at: 4.4, sfx: "splash" }],
  },
  {
    id: "advice",
    len: 13,
    mood: "sunny",
    lines: [
      { at: 1.2, to: 5.4, who: "JUSTO", en: "Power comes when you need it, kid. Not when you want it.", tr: "Güç, ihtiyacın olduğunda gelir evlat. İstediğinde değil." },
      { at: 5.9, to: 8.2, who: "MIMO", en: "You have it. Why don’t I?", tr: "Sende var. Bende neden yok?" },
      { at: 8.7, to: 12.4, who: "JUSTO", en: "I hope you never need it.", tr: "Umarım hiç ihtiyacın olmaz." },
    ],
    cues: [],
  },
  {
    id: "rock",
    len: 7.5,
    mood: "tense",
    lines: [
      { at: 2, to: 4, who: "HOPO", en: "Uh… Mimo?", tr: "Şey… Mimo?" },
      { at: 4.6, to: 7.2, who: "MIMO", en: "HOPO! MOVE!", tr: "HOPO! KAÇ!" },
    ],
    cues: [{ at: 0.3, sfx: "rumble" }, { at: 3.4, sfx: "rumble" }],
  },
  {
    id: "wake",
    len: 7,
    mood: "none",
    lines: [{ at: 1.4, to: 3.4, who: "MIMO", en: "No. No, no, no…", tr: "Hayır. Hayır, hayır…" }],
    cues: [{ at: 0.4, sfx: "heart" }, { at: 1.4, sfx: "heart" }, { at: 2.4, sfx: "heart" }, { at: 3.5, sfx: "glow" }],
  },
  { id: "punch", len: 6, mood: "hero", lines: [], cues: [{ at: 0.2, sfx: "whoosh" }, { at: 1.8, sfx: "hit" }, { at: 1.9, sfx: "boom" }] },
  { id: "title", len: 4.5, mood: "hero", lines: [], cues: [{ at: 0.2, sfx: "boom" }] },
  {
    id: "proud",
    len: 12,
    mood: "hero",
    lines: [
      { at: 0.4, to: 2.8, who: "HOPO", en: "You flew! You really flew!", tr: "Uçtun! Gerçekten uçtun!" },
      { at: 3.2, to: 5.6, who: "DUKO", en: "Did anybody film that? ANYBODY?", tr: "Bunu çeken oldu mu? KİMSE?" },
      { at: 7.4, to: 11, who: "JUSTO", en: "So. It is time.", tr: "Demek zamanı geldi." },
    ],
    cues: [{ at: 0.4, sfx: "hop" }, { at: 6.4, sfx: "wind" }],
  },
  {
    id: "train",
    len: 18,
    mood: "hero",
    lines: [
      { at: 0.5, to: 2.8, who: "JUSTO", en: "Hit me.", tr: "Vur bana." },
      { at: 3.2, to: 5, who: "MIMO", en: "What if I hurt you?", tr: "Ya canını yakarsam?" },
      { at: 8.2, to: 9.8, who: "JUSTO", en: "Again.", tr: "Tekrar." },
      { at: 12.6, to: 14, who: "JUSTO", en: "Again.", tr: "Tekrar." },
      { at: 15.4, to: 17.7, who: "JUSTO", en: "…Better.", tr: "…Daha iyi." },
    ],
    cues: [{ at: 5.4, sfx: "whoosh" }, { at: 6.3, sfx: "hit" }, { at: 7.1, sfx: "boom" }, { at: 10, sfx: "whoosh" }, { at: 10.8, sfx: "hit" }, { at: 11.6, sfx: "boom" }, { at: 14.1, sfx: "whoosh" }, { at: 14.8, sfx: "hit" }],
  },
  {
    id: "evening",
    len: 24,
    mood: "evening",
    lines: [
      { at: 1.2, to: 4.4, who: "MIMO", en: "When you were a hero… were you scared?", tr: "Kahramanken… korkuyor muydun?" },
      { at: 5, to: 6.8, who: "JUSTO", en: "Every day.", tr: "Her gün." },
      { at: 7.3, to: 8.8, who: "MIMO", en: "Of what?", tr: "Neyden?" },
      { at: 9.8, to: 13.4, who: "JUSTO", en: "That one day I would have to choose.", tr: "Bir gün seçmek zorunda kalmaktan." },
      { at: 14.8, to: 17.4, who: "JUSTO", en: "Here. It was always for you.", tr: "Al. Bu hep senin içindi." },
      { at: 18, to: 20.6, who: "MIMO", en: "I want to be just like you.", tr: "Tıpkı senin gibi olmak istiyorum." },
      { at: 21.6, to: 23.7, who: "JUSTO", en: "…Go home, kid.", tr: "…Eve git evlat." },
    ],
    cues: [{ at: 0.2, sfx: "wind" }, { at: 14.4, sfx: "wind" }],
  },
  {
    id: "council",
    len: 17,
    mood: "dark",
    lines: [
      { at: 0.6, to: 3.2, who: "", en: "That night. The Old Guard meets.", tr: "O gece. Eski Muhafızlar toplanır." },
      { at: 3.7, to: 7.4, who: "ODA", en: "The little one has the sprout. Now we can open the deep.", tr: "Filiz küçükte. Artık derini açabiliriz." },
      { at: 7.9, to: 10.6, who: "BRISK", en: "And the kid? Will it live?", tr: "Peki ya çocuk? Yaşayacak mı?" },
      { at: 11.4, to: 13, who: "VELA", en: "…No.", tr: "…Hayır." },
      { at: 14.8, to: 16.7, who: "BRISK", en: "Who’s there?", tr: "Kim var orada?" },
    ],
    cues: [{ at: 14, sfx: "off" }],
  },
  {
    id: "attack",
    len: 13,
    mood: "none",
    lines: [
      { at: 4.6, to: 6, who: "VELA", en: "BRISK!", tr: "BRISK!" },
      { at: 9.4, to: 12.4, who: "ODA", en: "Show me your face!", tr: "Göster yüzünü!" },
    ],
    cues: [{ at: 0.4, sfx: "heart" }, { at: 1.4, sfx: "heart" }, { at: 2.4, sfx: "whoosh" }, { at: 2.9, sfx: "hit" }, { at: 3.1, sfx: "boom" }, { at: 5.8, sfx: "whoosh" }, { at: 6.7, sfx: "hit" }, { at: 6.9, sfx: "boom" }, { at: 9, sfx: "heart" }, { at: 10, sfx: "heart" }, { at: 11, sfx: "heart" }, { at: 12, sfx: "heart" }],
  },
  {
    id: "reveal",
    len: 16,
    mood: "dark",
    lines: [
      { at: 3.4, to: 5.4, who: "ODA", en: "Justo…? Why?", tr: "Justo…? Neden?" },
      { at: 6.6, to: 9.4, who: "JUSTO", en: "I made this pond safe. All my life.", tr: "Bu göleti ben korudum. Ömrüm boyunca." },
      { at: 10, to: 13, who: "JUSTO", en: "You will not touch that kid.", tr: "O çocuğa dokunmayacaksınız." },
    ],
    cues: [{ at: 0.6, sfx: "thunder" }, { at: 9.6, sfx: "thunder" }, { at: 14.2, sfx: "whoosh" }, { at: 14.6, sfx: "hit" }, { at: 14.7, sfx: "boom" }],
  },
  { id: "witness", len: 6.5, mood: "none", lines: [], cues: [{ at: 0.2, sfx: "wind" }, { at: 2.4, sfx: "heart" }, { at: 3.4, sfx: "heart" }, { at: 4.4, sfx: "heart" }] },
  {
    id: "home",
    len: 10,
    mood: "evening",
    lines: [{ at: 3, to: 6, who: "MIMO", en: "Best… day… ever.", tr: "Hayatımın… en güzel… günü." }],
    cues: [{ at: 8, sfx: "off" }],
  },
  { id: "end", len: 5, mood: "none", lines: [], cues: [{ at: 0.4, sfx: "boom" }] },
];

export const LENGTH = SHOTS.reduce((n, s) => n + s.len, 0);

/** The shot at this second of the episode, and how far into the shot we are. */
export function shotAt(time: number): { shot: Shot; index: number; start: number; t: number } {
  let start = 0;
  for (let index = 0; index < SHOTS.length; index++) {
    const shot = SHOTS[index];
    if (time < start + shot.len || index === SHOTS.length - 1) return { shot, index, start, t: Math.min(shot.len, Math.max(0, time - start)) };
    start += shot.len;
  }
  throw new Error("No shots");
}

export const lineAt = (shot: Shot, t: number): Line | null => shot.lines.find((l) => t >= l.at && t < l.to) ?? null;

/** The sounds between two moments of the episode: after `from`, up to and with `to`. */
export function cuesBetween(from: number, to: number): Sfx[] {
  const out: Sfx[] = [];
  let start = 0;
  for (const s of SHOTS) {
    for (const c of s.cues) if (start + c.at > from && start + c.at <= to) out.push(c.sfx);
    start += s.len;
  }
  return out;
}
