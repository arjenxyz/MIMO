import type { ItemKind } from "./market";
import { SPEC } from "./designSpec";

/**
 * Long prompts for people who make their picture with an AI: one for each kind of thing. The numbers come from
 * lib/designSpec.ts, so a new size changes the prompts too. They are in English, which picture tools follow best.
 */
export type Style = "pixel" | "cartoon" | "painted";
export const STYLES: { id: Style; tr: string; en: string }[] = [
  { id: "pixel", tr: "Piksel", en: "Pixel art" },
  { id: "cartoon", tr: "Çizgi film", en: "Cartoon" },
  { id: "painted", tr: "Boyama", en: "Painted" },
];
export const IDEAS: Record<ItemKind, { tr: string; en: string }> = {
  frame: { tr: "nilüferler ve iki koi balığı", en: "water lilies and two koi fish" },
  card: { tr: "sisli bir çam ormanı, yerde mantarlar", en: "a misty pine forest with mushrooms on the ground" },
  banner: { tr: "gün batımında deniz feneri ve küçük bir tekne", en: "a lighthouse and a small boat at sunset" },
};
/** The colour an AI paints where the picture must be empty, when it can't leave it empty. lib/designFit.ts takes it out. */
export const KEY = "#FF00FF";

const pct = (part: number, of: number) => `${Math.round((part / of) * 100)}%`;
const list = (items: string[]) => items.map((x) => `- ${x}`).join("\n");
const steps = (items: string[]) => items.map((x, i) => `${i + 1}. ${x}`).join("\n");

const LOOK: Record<Style, (grid: string) => string[]> = {
  pixel: (grid) => [
    `Real pixel art, like a well-made handheld game from the 1990s. Work on one small grid (${grid}) and show it bigger with hard edges.`,
    "Every pixel is the same size and a perfect square. All pixels sit on the same grid. Never mix big and small pixels.",
    "24 to 40 colours in total. Shade with 2 or 3 steps of each colour. No blur, no soft edges, no glow, no smooth colour changes. A little dithering in the sky or the water is fine.",
    "Clear shapes with a slightly darker line of the same colour around the main things, not a black line.",
    "One light from the upper left.",
  ],
  cartoon: () => [
    "A clean, modern cartoon with big, round, friendly shapes, like a sticker or a children’s app.",
    "Flat colours: 6 to 9 colours that fit together, each with one lighter and one darker step. No photo textures, no noise.",
    "Soft corners and even lines. Every shape can be understood without its details.",
    "One light from the upper left, one simple shadow step.",
  ],
  painted: () => [
    "A warm, hand-painted picture-book look, like gouache on paper. You can see soft brush marks, but the shapes stay clear.",
    "A calm palette: 3 main colours, 2 quiet ones and 1 bright colour for the most important thing.",
    "Big areas of colour first, few small details. No photo look, no 3D look.",
    "One warm light from the upper left.",
  ],
};
const NEVER = [
  "No words, letters, numbers, signs, logos, signatures or watermarks, in any language.",
  "No real people and no photo of a person.",
  "Nothing from a game, film, series, cartoon, brand or another artist’s work. No known characters, also not in other colours. Everything is new.",
  "Nothing violent, sexual, hateful or scary. It must be fine for a 10-year-old.",
];

export type Wish = { idea: string; style: Style; /** Only for a card: dark picture, white words. */ dark?: boolean };

function frame(style: string[]): string[] {
  const { w, h, face } = SPEC.frame;
  const band = (w - face) / 2;
  return [
    `WHAT IT IS
A decorative ring that goes around a round profile picture in a friendly online community. It is laid over the member’s photo, and the photo is seen through the empty hole in the middle. People see it about 110 pixels wide on a profile and only about 50 pixels wide in the chat. So it must be easy to understand when it is tiny.`,
    `CANVAS AND SHAPE
${list([
  `A square canvas, exactly 1:1. The final size is ${w} × ${h} pixels. If you can only make bigger pictures, make a big square, such as 1024 × 1024.`,
  `One perfect round hole, exactly in the middle of the canvas. It is ${pct(face, w)} as wide as the canvas (${face} of ${w} pixels). The hole is completely empty.`,
  `All of the drawing is in the thin band between the hole and the edge of the canvas. That band is only about ${pct(band, w)} of the canvas width on each side (${band} pixels). So the ring is THIN and the hole is VERY BIG. Most pictures like this get a hole that is much too small: make it bigger than feels normal.`,
  "The inner side of the ring touches the hole everywhere. There is no empty gap between the ring and the hole.",
  "Only two or three small parts (an ear, a leaf, a tail, a hat) may come over the edge of the hole, and only a little: at most 4% of the canvas width.",
  "The four corners outside the ring may be used for a detail that sticks out. Nothing is cut off by the edge of the canvas.",
])}`,
    `HOW TO BUILD IT
${list([
  "The ring itself is made from my idea. Do not draw a plain ring and put stickers on it.",
  "Put one main detail at the top or at one lower side. Add two or three smaller details to balance it. The rest of the ring is calm and repeats.",
  `Use thick, simple shapes. Nothing is thinner than ${pct(16, w)} of the canvas width (16 of ${w} pixels), because thin lines disappear in the chat.`,
  "It must look good on a white page and on a very dark page. Give it strong middle colours. If a part is almost white or almost black, put a thin line in another colour around it.",
])}`,
    `STYLE\n${list(style)}`,
    `EMPTY PARTS (very important)
${list([
  "Everything that is not the ring is empty: the hole in the middle AND the area outside the ring. Save it as a PNG with real transparency.",
  `If you can’t make real transparency, fill both empty parts with one flat colour: pure magenta ${KEY}. It has no shadow, no gradient, no texture and no glow. Then don’t use magenta or hot pink anywhere in the ring.`,
  "Never paint a grey and white checkerboard. Never put a face, a person, an avatar or a sample photo in the hole.",
])}`,
    `NEVER\n${list([...NEVER, "No second ring, no round button, no phone, no screen and no page around it. Show only the frame itself, from the front, not from the side."])}`,
    `CHECK IT BEFORE YOU SHOW IT
${steps([
  `Is the hole a perfect circle, in the exact middle, about ${pct(face, w)} of the width? If it is smaller, make it bigger and draw again.`,
  "Is the hole completely empty, and is everything outside the ring empty too?",
  "Does the ring touch the hole all the way around?",
  "Make it 50 pixels wide in your mind. Can you still see what it is? If not, use fewer and bigger shapes.",
])}`,
    `THE FILE
If you can work on files with code, give me one PNG of exactly ${w} × ${h} pixels, with real transparency in the middle and outside, smaller than 2 MB. If you can’t, give me the biggest and cleanest picture you have. I will finish it myself.`,
  ];
}

function card(style: string[], dark: boolean): string[] {
  const { w, h, under, edge, stage } = SPEC.card;
  const floor = pct(h - stage, h);
  return [
    `WHAT IT IS
The background picture of a profile card in a friendly online community. The member’s name, a round photo and a few lines of text stand on top of it. So it is a quiet background, not a poster: the words must be easy to read everywhere.`,
    `CANVAS AND SHAPE
${list([
  `An upright canvas, exactly 2:3 (width to height). The final size is ${w} × ${h} pixels. If you can only make bigger pictures, 1024 × 1536 has the same shape.`,
  `THE TOP THIRD (from 0% to ${pct(under, h)} of the height) is hidden behind another picture. Nobody sees it. Fill it with plain sky or plain colour that goes on naturally, and put nothing important there.`,
  `THE MIDDLE (from ${pct(under, h)} to ${floor}) is behind the words. Keep it calm: soft, wide shapes and small differences between light and dark. Far hills, water, mist or sky are good here.`,
  `THE BOTTOM STRIP (from ${floor} to 100%) is the only part with no words over it. It is the stage: everything important in my idea is here. It is low and wide, about ${(w / stage).toFixed(1)} times as wide as it is high. So use a clear ground line at the very bottom, and small, low things next to each other: animals, plants, stones, a boat, a fire. They stand on the ground, and they fit into the strip with their heads and tops.`,
  "Tall things such as trees or towers may begin in the strip and go up, but only at the left and right, and they get paler and simpler above the strip.",
  `The outer ${pct(edge, w)} on the left and on the right may be cut off. Let the picture go on there, but put no head and no main thing in it. The bottom is never cut off.`,
])}`,
    `LIGHT AND COLOUR
${list([
  dark
    ? "This is a DARK card, and the words on it are white. The whole picture stays dark: night, deep water, a dark forest or a dark room. No big light areas. Small lights such as stars, windows or fireflies are good, away from the middle."
    : "This is a LIGHT card, and the words on it are almost black. The whole picture stays light: morning, snow, pale sky, soft sand or a bright room. No big dark areas.",
  `The website puts a half clear ${dark ? "dark" : "light"} colour over the picture behind the words, so that part looks paler than in your file. The bottom strip stays clear and strong, so put the best colours there.`,
  "Use one main colour and two that fit it. The colour at the top and the colour at the bottom belong together.",
])}`,
    `STYLE\n${list(style)}`,
    `NEVER\n${list([
      ...NEVER,
      "No name, no round photo, no buttons, no text boxes, no lines for text, no card border, no rounded corners and no phone. Those are added later by the website. Give me only the background picture, and fill the canvas to all four edges.",
      "Nothing big in the centre of the picture. No strong pattern of small dots, stripes or leaves behind the words.",
    ])}`,
    `CHECK IT BEFORE YOU SHOW IT
${steps([
  "Cover the top third with your hand. Is the picture still complete, and is my idea still there?",
  `Think of ${dark ? "white" : "black"} words from ${pct(under, h)} to ${floor} of the height. Can every word be read easily? If not, make that part calmer.`,
  `Look only at the lowest ${pct(stage, h)} of the picture. Is my whole idea in it, and is no head cut off? Is everything away from the left and right edges?`,
  `Is the whole picture really ${dark ? "dark" : "light"}, from the top to the bottom?`,
])}`,
    `THE FILE
If you can work on files with code, give me one PNG, WebP or JPG of exactly ${w} × ${h} pixels, smaller than 2 MB. If you can’t, give me the biggest and cleanest upright 2:3 picture you have. I will finish it myself.`,
  ];
}

function banner(style: string[]): string[] {
  const { w, h, edge, face, close } = SPEC.banner;
  return [
    `WHAT IT IS
The wide picture at the top of a profile card in a friendly online community. People see it only about 320 × 120 pixels big, so it needs one clear idea and big shapes, like a small stage.`,
    `CANVAS AND SHAPE
${list([
  `The finished banner is very wide: 8:3 (${w} × ${h} pixels).`,
  "If you can make a picture in exactly this shape, do that. If you can’t, make the widest one you can (for example 1536 × 1024 or 16:9) and work like this: think of a STRIP across the middle of the canvas. It goes from the left edge to the right edge, and its height is 3/8 of its width. I will cut out this strip and throw away everything above and below it.",
  "So everything important is inside the strip. Above it there is only more plain sky, and below it only more plain ground or water. Don’t draw the edges of the strip.",
])}`,
    `WHERE THINGS GO, INSIDE THE STRIP
${list([
  `LOWER LEFT: a big round photo covers it, from the left edge to ${pct(face.x + face.r, w)} of the width and from ${pct(face.y - face.r, h)} of the height down to the bottom. Draw only ground, water or grass there, and no characters.`,
  `RIGHT SIDE, from about 42% to 94% of the width: this is the stage. The main thing of my idea stands here, a little to the right of the centre, about 60% as high as the strip.`,
  `UPPER RIGHT CORNER: a small round button covers it, from ${pct(close.x, w)} to ${pct(close.x + close.s, w)} of the width and down to ${pct(close.y + close.s, h)} of the height. Only sky there.`,
  "UPPER LEFT: sky with one small, quiet detail, such as a cloud, a bird, a star or a far hill.",
  `The outer ${pct(edge, h)} at the top and at the bottom, and ${pct(edge, w)} on the left and right, may be cut off. Nothing important touches it.`,
])}`,
    `HOW TO BUILD IT
${list([
  "Three layers: a simple sky or back wall, something far away (hills, houses, trees, waves), and a clear ground line at about 75% of the height of the strip.",
  "One main thing and at most two helpers, such as small animals or objects that do something together. People should want to look a second time.",
  "Strong difference between the main thing and what is behind it: light on dark, or dark on light.",
  "Nothing is thinner than 1% of the width. Small texture turns into noise at this size.",
])}`,
    `STYLE\n${list(style)}`,
    `NEVER\n${list([...NEVER, "No profile card, no round photo, no button, no border, no rounded corners, no phone and no website around it. Those are added later. Give me only the picture, and fill the canvas to all four edges."])}`,
    `CHECK IT BEFORE YOU SHOW IT
${steps([
  "Look only at the middle strip (8:3). Is my whole idea inside it? Is no head, roof or treetop cut off?",
  "Put your hand on the lower left. Is nothing important hidden?",
  "Is the upper right corner of the strip only sky?",
  "Make it 320 pixels wide in your mind. Do you understand the picture in one second? If not, use fewer and bigger things.",
])}`,
    `THE FILE
If you can work on files with code, cut out the strip and give me one PNG, WebP or JPG of exactly ${w} × ${h} pixels, smaller than 2 MB. If you can’t, give me the widest and cleanest picture you have. I will cut it myself.`,
  ];
}

const JOB: Record<ItemKind, string> = {
  frame: "You are an experienced game artist who draws avatar frames. Make ONE picture for me: a frame for a round profile picture.",
  card: "You are an experienced illustrator who makes backgrounds that stand quietly behind text. Make ONE picture for me: the background of a profile card.",
  banner: "You are an experienced background artist for games. Make ONE picture for me: a very wide banner for the top of a profile card.",
};
/** Pixels on the small grid. Our own drawings use the same. */
export const GRID: Record<ItemKind, string> = { frame: "52 × 52", card: "160 × 240", banner: "160 × 60" };

export function designPrompt(kind: ItemKind, { idea, style, dark = false }: Wish): string {
  const look = LOOK[style](GRID[kind]);
  const parts = kind === "frame" ? frame(look) : kind === "card" ? card(look, dark) : banner(look);
  const mine = idea.replace(/\s+/g, " ").trim();
  return [
    JOB[kind],
    `MY IDEA\n${mine || `[Write your idea here. For example: ${IDEAS[kind].en}]`}\n(My idea may be in Turkish. Understand it, but never write its words in the picture.)`,
    ...parts,
    "Don’t ask me questions first. Make the picture now, and then tell me in one sentence what you would make better.",
  ].join("\n\n");
}

/** What to write next, when the first picture isn't right yet. */
export const REPAIRS: Record<ItemKind, { tr: string; en: string; say: string }[]> = {
  frame: [
    { tr: "Ortadaki boşluk küçük kaldı", en: "The hole is too small", say: `Keep the same drawing, but make the hole in the middle much bigger: ${pct(SPEC.frame.face, SPEC.frame.w)} of the canvas width. Make the ring thinner, so it only fills the thin band between the hole and the edge of the canvas.` },
    { tr: "Ortası ya da dışı dolu geldi", en: "The middle or the outside isn’t empty", say: `Keep the ring exactly as it is. Fill the hole in the middle and everything outside the ring with one flat colour, pure magenta ${KEY}: no checkerboard, no shadow, no gradient and no person.` },
    { tr: "Çok ince ve karışık", en: "It is too thin and too busy", say: "Use half as many details and make every shape two times thicker. It must be easy to understand when it is only 50 pixels wide." },
  ],
  card: [
    { tr: "Ortası çok karışık, yazı okunmaz", en: "The middle is too busy for words", say: `Keep the lowest ${pct(SPEC.card.stage, SPEC.card.h)}. Make everything from ${pct(SPEC.card.under, SPEC.card.h)} to ${pct(SPEC.card.h - SPEC.card.stage, SPEC.card.h)} of the height much calmer: only soft, wide shapes in nearly the same colour, so words can be read on top.` },
    { tr: "Üstüne yazı ya da çerçeve çizdi", en: "It drew words, boxes or a border", say: "Take away all words, boxes, buttons, borders and round photos. Give me only the background picture, and fill the canvas to all four edges." },
    { tr: "Önemli şey yukarıda ya da kenarda kaldı", en: "The main thing is too high or too near the edge", say: `Move the main things down into the lowest ${pct(SPEC.card.stage, SPEC.card.h)} of the picture and make them small enough to fit there, away from the left and right edges. Everything above is calm, and the top third is plain.` },
  ],
  banner: [
    { tr: "Önemli şey sol altta kaldı", en: "The main thing is in the lower left", say: `Move the main thing to the right side, between 42% and 94% of the width. Leave the lower left with only ground or water, because a round photo covers it.` },
    { tr: "Kesince üstü ya da altı gidiyor", en: "The top or the bottom gets cut off", say: "Make everything smaller and put it inside a strip in the middle of the canvas that is 8:3. Above the strip there is only plain sky, and below it only plain ground." },
    { tr: "Küçükken anlaşılmıyor", en: "You can’t see what it is when it is small", say: "Keep one main thing and at most two small helpers. Make the main thing bigger, make the background simpler, and use a stronger difference between them." },
  ],
};
