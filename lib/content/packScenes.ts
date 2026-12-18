/**
 * One picture word for each Oxford pack, always a word that is in that pack,
 * and the first and last word of the pack (the packs go in A to Z order).
 * Made from supabase/migrations/20261215000000_oxford3000.sql.
 */
export type PackScene = { word: string; from: string; to: string };

export const PACK_SCENES: Record<string, PackScene> = {
  "ox3000-a1-1": { word: "bicycle", from: "a", to: "bread" },
  "ox3000-a1-2": { word: "camera", from: "break", to: "dialogue" },
  "ox3000-a1-3": { word: "football", from: "dictionary", to: "football" },
  "ox3000-a1-4": { word: "guitar", from: "for", to: "island" },
  "ox3000-a1-5": { word: "mountain", from: "it", to: "music" },
  "ox3000-a1-6": { word: "plane", from: "must", to: "policeman" },
  "ox3000-a1-7": { word: "rain", from: "pool", to: "sleep" },
  "ox3000-a1-8": { word: "tea", from: "slow", to: "tomato" },
  "ox3000-a1-9": { word: "train", from: "tomorrow", to: "yourself" },
  "ox3000-a2-1": { word: "bridge", from: "ability", to: "burn" },
  "ox3000-a2-2": { word: "castle", from: "businessman", to: "develop" },
  "ox3000-a2-3": { word: "forest", from: "device", to: "forward" },
  "ox3000-a2-4": { word: "gift", from: "fresh", to: "lazy" },
  "ox3000-a2-5": { word: "moon", from: "lead", to: "patient" },
  "ox3000-a2-6": { word: "planet", from: "pattern", to: "roof" },
  "ox3000-a2-7": { word: "ship", from: "round", to: "successful" },
  "ox3000-a2-8": { word: "tower", from: "such", to: "zero" },
  "ox3000-b1-1": { word: "bee", from: "absolutely", to: "chest" },
  "ox3000-b1-2": { word: "drum", from: "childhood", to: "element" },
  "ox3000-b1-3": { word: "helicopter", from: "embarrassed", to: "horrible" },
  "ox3000-b1-4": { word: "leaf", from: "horror", to: "obvious" },
  "ox3000-b1-5": { word: "portrait", from: "obviously", to: "reaction" },
  "ox3000-b1-6": { word: "robot", from: "reality", to: "string" },
  "ox3000-b1-7": { word: "tent", from: "strongly", to: "youth" },
  "ox3000-b2-1": { word: "bacteria", from: "abandon", to: "concerned" },
  "ox3000-b2-2": { word: "creature", from: "conduct", to: "ensure" },
  "ox3000-b2-3": { word: "feather", from: "enthusiasm", to: "institute" },
  "ox3000-b2-4": { word: "landscape", from: "institution", to: "phenomenon" },
  "ox3000-b2-5": { word: "satellite", from: "philosophy", to: "significantly" },
  "ox3000-b2-6": { word: "tropical", from: "silence", to: "zone" },
};
