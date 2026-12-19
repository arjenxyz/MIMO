/**
 * Nicknames for the live class game. The same check runs in the database
 * (live_nick_problem in the live_game migration), so a changed list here must
 * change there too. Letters are folded (Turkish letters to plain ones, digits and
 * signs that stand for letters, repeated letters), so "s.1.k", "f u u c k" and
 * "orrrospu" are caught too.
 */

/** Blocked anywhere in the name, after folding. */
export const LONG_WORDS = [
  // Turkish
  "orospu",
  "siktir",
  "sikik",
  "sikis",
  "sikim",
  "sikiyim",
  "sikerim",
  "sikeyim",
  "yarak",
  "amcik",
  "aminak",
  "anani",
  "ananin",
  "gavat",
  "kahpe",
  "pezevenk",
  "yavsak",
  "serefsiz",
  "surtuk",
  "fahise",
  "kaltak",
  "pust",
  "tasak",
  "godos",
  "ibne",
  "gerizekali",
  "salak",
  "aptal",
  "gotveren",
  "gotlek",
  // English
  "fuck",
  "shit",
  "bitch",
  "cunt",
  "pusy",
  "ashole",
  "bastard",
  "whore",
  "slut",
  "niger",
  "niga",
  "fagot",
  "retard",
  "porn",
  "penis",
  "vagina",
  "dildo",
  "nazi",
  "hitler",
] as const;

/** Blocked as a whole word (or the whole name), because inside other words they are harmless. */
export const SHORT_WORDS = [
  "am",
  "amk",
  "aq",
  "oc",
  "pic",
  "sik",
  "got",
  "mal",
  "dick",
  "cock",
  "tits",
  "cum",
  "fag",
  "rape",
  "sex",
  "sexy",
  "ass",
] as const;

const TR_FROM = "İIıŞşÇçĞğÖöÜüÂâÎîÛû";
const TR_TO = "iiissccggoouuaaiiuu";
const LEET_FROM = "0134578@$!|+9";
const LEET_TO = "oieastbasiitg";

function translate(s: string, from: string, to: string) {
  let out = "";
  for (const ch of s) {
    const i = from.indexOf(ch);
    out += i >= 0 ? to[i] : ch;
  }
  return out;
}

/** Lower case, plain letters, digits read as letters. */
export function foldNick(s: string) {
  return translate(translate(s, TR_FROM, TR_TO).toLowerCase(), LEET_FROM, LEET_TO);
}

const squeeze = (s: string) => s.replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");

export type NickProblem = "length" | "chars" | "bad";

/** Why a nickname can't be used, or null when it is fine. */
export function nickProblem(raw: string): NickProblem | null {
  const nick = raw.trim().replace(/\s+/g, " ");
  if ([...nick].length < 2 || [...nick].length > 16) return "length";
  if (!/^[\p{L}\p{N} ._-]+$/u.test(nick) || !/\p{L}/u.test(nick)) return "chars";
  const folded = foldNick(nick);
  const whole = squeeze(folded);
  if (LONG_WORDS.some((w) => whole.includes(w))) return "bad";
  const tokens = folded
    .split(/[^a-z]+/)
    .map(squeeze)
    .filter(Boolean);
  if ((SHORT_WORDS as readonly string[]).includes(whole) || tokens.some((t) => (SHORT_WORDS as readonly string[]).includes(t))) return "bad";
  return null;
}

/** Two names that look the same in the room count as the same name. */
export function nickKey(raw: string) {
  return squeeze(foldNick(raw.trim()));
}

export const NICK_MESSAGE: Record<NickProblem, string> = {
  length: "Use 2 to 16 letters.",
  chars: "Use letters and numbers only.",
  bad: "Please choose a kind name.",
};
