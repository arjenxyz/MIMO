import { nickProblem } from "./live/nick";

/** Latin letters, Turkish ones included (ç ğ ı İ ö ş ü). The server checks the same set. */
const LETTER = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F]/;
const ONLY_LETTERS = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F]+$/;

/** Keep only letters: no spaces, digits, signs or emoji, whether typed or pasted. One word, 16 letters at most. */
export function onlyLetters(raw: string) {
  return Array.from(raw.normalize("NFC"))
    .filter((ch) => LETTER.test(ch))
    .slice(0, 16)
    .join("");
}

export type NameProblem = "length" | "letters" | "bad";

export const NAME_MESSAGE: Record<NameProblem, string> = {
  length: "Use 2 to 16 letters.",
  letters: "Use letters only, as one word.",
  bad: "Please choose a kind name.",
};

/** Why a name can't be used, or null when it is fine. */
export function nameProblem(name: string): NameProblem | null {
  const n = [...name].length;
  if (n < 2 || n > 16) return "length";
  if (!ONLY_LETTERS.test(name)) return "letters";
  if (nickProblem(name)) return "bad";
  return null;
}

/** The first word of a name from elsewhere (a Google account), as a usable name, or null. */
export function firstName(full: string | null | undefined) {
  const word = (full ?? "").trim().split(/\s+/)[0] ?? "";
  const name = onlyLetters(word);
  return name && !nameProblem(name) ? name : null;
}
