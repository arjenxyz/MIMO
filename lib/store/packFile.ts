import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Entry, Example, Pack, Sense } from "@/lib/content/types";

/**
 * A .mimo file is a zip with manifest.json and entries.json.
 * Everything needed to study is inside, so importing it needs no server and no AI.
 */
export const PACK_FORMAT = 1;
export const PACK_LIMITS = { bytes: 2 * 1024 * 1024, entries: 2000, sensesPerEntry: 3 } as const;

export type PackManifest = {
  format: number;
  id: string;
  name: string;
  description: string;
  color: string;
  author?: string;
  version: number;
  count: number;
  createdAt: string;
  senseIds: string[];
};

export class PackFileError extends Error {}

export function encodePack(pack: Pack): Uint8Array {
  const manifest: PackManifest = {
    format: PACK_FORMAT,
    id: pack.id,
    name: pack.name,
    description: pack.description,
    color: pack.color,
    author: pack.author,
    version: pack.version,
    count: pack.senseIds.length,
    createdAt: new Date().toISOString(),
    senseIds: pack.senseIds,
  };
  return zipSync(
    {
      "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
      "entries.json": strToU8(JSON.stringify(pack.entries)),
    },
    { level: 9 }
  );
}

const str = (v: unknown, max: number): string => {
  if (typeof v !== "string") throw new PackFileError("Beklenen metin alanı eksik.");
  return v.slice(0, max);
};
const optStr = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);
const strList = (v: unknown, maxItems: number, maxLen: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, maxItems).map((x) => x.slice(0, maxLen)) : [];

function readExample(v: unknown): Example | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.en !== "string" || typeof o.form !== "string") return null;
  return { en: o.en.slice(0, 300), tr: optStr(o.tr, 300), form: o.form.slice(0, 40) };
}

function readSense(v: unknown, i: number, entryId: string): Sense {
  if (!v || typeof v !== "object") throw new PackFileError("Bir anlam kaydı bozuk.");
  const o = v as Record<string, unknown>;
  return {
    id: optStr(o.id, 80) || `${entryId}#${i + 1}`,
    position: i + 1,
    tr: str(o.tr, 120),
    en: optStr(o.en, 300) ?? "",
    collocations: strList(o.collocations, 3, 60),
    synonyms: strList(o.synonyms, 6, 40),
    accepted: strList(o.accepted, 4, 40),
    forms: strList(o.forms, 8, 40),
    hintTr: optStr(o.hintTr, 200),
    hasRecall: o.hasRecall !== false,
    examples: (Array.isArray(o.examples) ? o.examples : []).map(readExample).filter((x): x is Example => !!x).slice(0, 4),
  };
}

function readEntry(v: unknown): Entry {
  if (!v || typeof v !== "object") throw new PackFileError("Bir kelime kaydı bozuk.");
  const o = v as Record<string, unknown>;
  const id = str(o.id, 80);
  const lemma = str(o.lemma, 60).trim();
  if (!/^[A-Za-z][A-Za-z' -]*$/.test(lemma)) throw new PackFileError(`Geçersiz kelime: ${lemma.slice(0, 20)}`);
  const senses = (Array.isArray(o.senses) ? o.senses : []).slice(0, PACK_LIMITS.sensesPerEntry).map((s, i) => readSense(s, i, id));
  if (!senses.length) throw new PackFileError(`“${lemma}” için anlam yok.`);
  const quality = o.quality === "human" || o.quality === "ai_verified" ? o.quality : "user";
  return {
    id,
    lemma,
    pos: optStr(o.pos, 20) ?? "",
    ipa: optStr(o.ipa, 60),
    cefr: optStr(o.cefr, 2),
    family: strList(o.family, 8, 40),
    confusables: (Array.isArray(o.confusables) ? o.confusables : [])
      .filter((c): c is { lemma: string; tr: string } => !!c && typeof c === "object" && typeof (c as { lemma?: unknown }).lemma === "string")
      .slice(0, 3)
      .map((c) => ({ lemma: c.lemma.slice(0, 40), tr: String(c.tr ?? "").slice(0, 80) })),
    quality,
    senses,
  };
}

/** Reads and checks a .mimo file. Throws PackFileError with a message for the learner. */
export function decodePack(bytes: Uint8Array): Pack {
  if (bytes.byteLength > PACK_LIMITS.bytes) throw new PackFileError("Dosya 2 MB sınırını aşıyor.");
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => f.name === "manifest.json" || f.name === "entries.json" });
  } catch {
    throw new PackFileError("Bu bir MIMO paket dosyası değil.");
  }
  if (!files["manifest.json"] || !files["entries.json"]) throw new PackFileError("Paket dosyası eksik.");
  let manifest: Record<string, unknown>;
  let rawEntries: unknown;
  try {
    manifest = JSON.parse(strFromU8(files["manifest.json"]));
    rawEntries = JSON.parse(strFromU8(files["entries.json"]));
  } catch {
    throw new PackFileError("Paket dosyası okunamadı.");
  }
  if (manifest.format !== PACK_FORMAT) throw new PackFileError("Bu paket daha yeni bir MIMO sürümüyle yapılmış.");
  if (!Array.isArray(rawEntries)) throw new PackFileError("Paket dosyası okunamadı.");
  if (rawEntries.length > PACK_LIMITS.entries) throw new PackFileError("Bir pakette en fazla 2.000 kelime olabilir.");
  const entries = rawEntries.map(readEntry);
  const known = new Set(entries.flatMap((e) => e.senses.map((s) => s.id)));
  const senseIds = strList(manifest.senseIds, PACK_LIMITS.entries * 3, 80).filter((id) => known.has(id));
  return {
    id: str(manifest.id, 80),
    name: str(manifest.name, 80),
    description: optStr(manifest.description, 400) ?? "",
    color: /^#[0-9a-f]{6}$/i.test(String(manifest.color)) ? String(manifest.color) : "#2b44d6",
    kind: "user",
    author: optStr(manifest.author, 60),
    version: Number(manifest.version) || 1,
    count: senseIds.length,
    updatedAt: optStr(manifest.createdAt, 40) ?? new Date().toISOString(),
    senseIds: senseIds.length ? senseIds : [...known],
    entries,
  };
}

export function packFileName(name: string) {
  const slug = name
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "paket"}.mimo`;
}
