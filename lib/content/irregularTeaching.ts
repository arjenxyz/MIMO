import IPA_DATA from "./irregularIpa.json";

export type VerbForm = "v1" | "v2" | "v3";
export type VerbExample = { form: VerbForm; sentence: string; target: string; translation?: string };

const IPA_FALLBACK: Record<string, string> = {
  alighted: "/əˈlaɪtɪd/", alit: "/əˈlɪt/", awoken: "/əˈwoʊkən/", backslid: "/ˈbækˌslaɪd/", backslidden: "/ˈbækˌslɪdən/",
  bespoken: "/bɪˈspoʊkən/", betted: "/ˈbɛtɪd/", broadcasted: "/ˈbrɔdˌkæstɪd/", chid: "/ˈtʃɪd/", chidden: "/ˈtʃɪdən/",
  gainsaid: "/ˌɡeɪnˈsɛd/", girded: "/ˈɡɝdɪd/", hewed: "/ˈhjud/", kneeled: "/ˈnild/", mown: "/ˈmoʊn/",
  partook: "/pɑɹˈtʊk/", partaken: "/pɑɹˈteɪkən/", quitted: "/ˈkwɪtɪd/", rend: "/ˈɹɛnd/", sawn: "/ˈsɔn/",
  slink: "/ˈslɪŋk/", slunk: "/ˈslʌŋk/", smite: "/ˈsmaɪt/", smote: "/ˈsmoʊt/", spelt: "/ˈspɛlt/", spoilt: "/ˈspɔɪlt/",
  strewed: "/ˈstɹud/", stridden: "/ˈstɹɪdən/", strived: "/ˈstɹaɪvd/", thriven: "/ˈθɹɪvən/", unbind: "/ʌnˈbaɪnd/",
  underlain: "/ˌʌndɚˈleɪn/", underlay: "/ˌʌndɚˈleɪ/", waked: "/ˈweɪkt/", wetted: "/ˈwɛtɪd/",
};

const IPA_ROLE_OVERRIDES: Record<string, string> = {
  "read:v1": "/ˈɹid/", "read:v2": "/ˈɹɛd/", "read:v3": "/ˈɹɛd/",
  "lead:v1": "/ˈɫid/", "lead:v2": "/ˈɫɛd/", "lead:v3": "/ˈɫɛd/",
  "wind:v1": "/ˈwaɪnd/", "wind:v2": "/ˈwaʊnd/", "wind:v3": "/ˈwaʊnd/",
  "tear:v1": "/ˈtɛɹ/", "tear:v2": "/ˈtɔɹ/", "tear:v3": "/ˈtɔɹn/",
};

type DictionaryRow = Record<string, string>;
const ipaData = IPA_DATA as Record<string, DictionaryRow>;

function ipaFor(verb: string, form: VerbForm, word: string) {
  return IPA_ROLE_OVERRIDES[`${verb}:${form}`] ?? ipaData[verb]?.[word] ?? IPA_FALLBACK[word] ?? "";
}

type ExampleContext = { past: [string, string]; perfect: [string, string] };
const CONTEXT: Record<string, ExampleContext> = {
  be: { past: ["Yesterday, I", "at home."], perfect: ["I have", "here all day."] },
  have: { past: ["Yesterday, I", "a busy day."], perfect: ["I have", "many busy days."] },
  do: { past: ["Yesterday, I", "my homework."], perfect: ["I have", "it before."] },
  go: { past: ["Yesterday, I", "to school."], perfect: ["I have", "there before."] },
  get: { past: ["Yesterday, I", "a message."], perfect: ["I have", "many messages today."] },
  make: { past: ["Yesterday, I", "some tea."], perfect: ["I have", "tea for my friends."] },
  say: { past: ["Yesterday, I", "hello."], perfect: ["I have", "hello many times."] },
  see: { past: ["Yesterday, I", "my friend."], perfect: ["I have", "her before."] },
  come: { past: ["Yesterday, I", "home late."], perfect: ["I have", "home late before."] },
  take: { past: ["Yesterday, I", "the bus."], perfect: ["I have", "this bus before."] },
  know: { past: ["Yesterday, I", "the answer."], perfect: ["I have", "the answer before."] },
  think: { past: ["Yesterday, I", "about it."], perfect: ["I have", "about it before."] },
  give: { past: ["Yesterday, I", "her a book."], perfect: ["I have", "her books before."] },
  find: { past: ["Yesterday, I", "my keys."], perfect: ["I have", "my keys here before."] },
  tell: { past: ["Yesterday, I", "him the news."], perfect: ["I have", "him the news before."] },
  become: { past: ["Yesterday, it", "cold."], perfect: ["It has", "cold before."] },
  show: { past: ["Yesterday, I", "them my work."], perfect: ["I have", "them my work before."] },
  leave: { past: ["Yesterday, I", "home early."], perfect: ["I have", "home early before."] },
  feel: { past: ["Yesterday, I", "tired."], perfect: ["I have", "tired before."] },
  put: { past: ["Yesterday, I", "it on the table."], perfect: ["I have", "it there before."] },
  bring: { past: ["Yesterday, I", "my book."], perfect: ["I have", "it before."] },
  begin: { past: ["Yesterday, we", "the lesson."], perfect: ["We have", "lessons like this before."] },
  keep: { past: ["Yesterday, I", "the letter."], perfect: ["I have", "every letter."] },
  hold: { past: ["Yesterday, I", "her hand."], perfect: ["I have", "her hand before."] },
  write: { past: ["Yesterday, I", "a letter."], perfect: ["I have", "many letters."] },
  stand: { past: ["Yesterday, I", "near the door."], perfect: ["I have", "here before."] },
  hear: { past: ["Yesterday, I", "a noise."], perfect: ["I have", "that noise before."] },
  let: { past: ["Yesterday, I", "him go."], perfect: ["I have", "him go before."] },
  mean: { past: ["Yesterday, I", "it."], perfect: ["I have", "that before."] },
  set: { past: ["Yesterday, I", "the table."], perfect: ["I have", "it before."] },
  meet: { past: ["Yesterday, I", "my teacher."], perfect: ["I have", "her before."] },
  run: { past: ["Yesterday, I", "five kilometres."], perfect: ["I have", "this route before."] },
  pay: { past: ["Yesterday, I", "for lunch."], perfect: ["I have", "for lunch here before."] },
  sit: { past: ["Yesterday, I", "by the window."], perfect: ["I have", "here before."] },
  speak: { past: ["Yesterday, I", "to the class."], perfect: ["I have", "to them before."] },
  lie: { past: ["Yesterday, I", "on the bed."], perfect: ["I have", "here before."] },
  lead: { past: ["Yesterday, she", "the team."], perfect: ["She has", "us before."] },
  read: { past: ["Yesterday, I", "a story."], perfect: ["I have", "it before."] },
  grow: { past: ["Last year, the plant", "tall."], perfect: ["It has", "well this year."] },
  lose: { past: ["Yesterday, I", "my keys."], perfect: ["I have", "them before."] },
  eat: { past: ["Yesterday, I", "lunch at home."], perfect: ["I have", "there before."] },
  drink: { past: ["Yesterday, I", "a cup of tea."], perfect: ["I have", "tea here before."] },
  drive: { past: ["Yesterday, I", "to work."], perfect: ["I have", "that road before."] },
  fall: { past: ["Yesterday, the rain", "all day."], perfect: ["It has", "all night before."] },
  break: { past: ["Yesterday, I", "a glass."], perfect: ["I have", "many glasses."] },
  buy: { past: ["Yesterday, I", "a new book."], perfect: ["I have", "books here before."] },
  catch: { past: ["Yesterday, I", "the ball."], perfect: ["I have", "it before."] },
  choose: { past: ["Yesterday, I", "the blue one."], perfect: ["I have", "that one before."] },
  cut: { past: ["Yesterday, I", "the paper."], perfect: ["I have", "paper like this before."] },
  draw: { past: ["Yesterday, I", "a small house."], perfect: ["I have", "many houses."] },
  fly: { past: ["Yesterday, we", "to London."], perfect: ["We have", "there before."] },
  forget: { past: ["Yesterday, I", "my password."], perfect: ["I have", "it before."] },
  forgive: { past: ["Yesterday, she", "her friend."], perfect: ["She has", "him before."] },
  freeze: { past: ["Last night, the lake", "over."], perfect: ["It has", "over before."] },
  hide: { past: ["Yesterday, I", "the key."], perfect: ["I have", "it here before."] },
  hit: { past: ["Yesterday, the ball", "the window."], perfect: ["It has", "the window before."] },
  hurt: { past: ["Yesterday, I", "my arm."], perfect: ["I have", "it before."] },
  ride: { past: ["Yesterday, I", "my bike."], perfect: ["I have", "this bike before."] },
  ring: { past: ["Yesterday, the phone", "twice."], perfect: ["It has", "twice before."] },
  rise: { past: ["Yesterday, the sun", "at six."], perfect: ["It has", "early before."] },
  sell: { past: ["Yesterday, I", "my old bike."], perfect: ["I have", "many bikes."] },
  send: { past: ["Yesterday, I", "a message."], perfect: ["I have", "many messages."] },
  shake: { past: ["Yesterday, I", "the bottle."], perfect: ["I have", "it before."] },
  sing: { past: ["Yesterday, we", "a song."], perfect: ["We have", "this song before."] },
  sleep: { past: ["Yesterday, I", "for eight hours."], perfect: ["I have", "well here before."] },
  swim: { past: ["Yesterday, I", "in the sea."], perfect: ["I have", "here before."] },
  teach: { past: ["Yesterday, she", "us English."], perfect: ["She has", "us before."] },
  throw: { past: ["Yesterday, I", "the ball."], perfect: ["I have", "it before."] },
  understand: { past: ["Yesterday, I", "the question."], perfect: ["I have", "this question before."] },
  wear: { past: ["Yesterday, I", "my blue coat."], perfect: ["I have", "it many times."] },
  win: { past: ["Yesterday, our team", "the game."], perfect: ["It has", "many games."] },
};

/** Everyday verbs first: these have hand-written example sentences. */
export const COMMON_VERBS = Object.keys(CONTEXT);

export function patternOf(base: string, past: string, participle: string): "AAA" | "ABB" | "ABA" | "ABC" {
  if (base === past && past === participle) return "AAA";
  if (past === participle) return "ABB";
  if (base === participle) return "ABA";
  return "ABC";
}

export function examplesFor(base: string, past: string, participle: string): VerbExample[] {
  const context = CONTEXT[base];
  const p2 = context ? `${context.past[0]} ${past} ${context.past[1]}` : `Yesterday, I ${past}.`;
  const p3 = context ? `${context.perfect[0]} ${participle} ${context.perfect[1]}` : `I have ${participle} before.`;
  const tail = context?.past[1] ?? ".";
  const p1 = `I can ${base}${tail === "." ? "." : ` ${tail}`}`;
  return [
    { form: "v1", sentence: p1, target: base },
    { form: "v2", sentence: p2, target: past },
    { form: "v3", sentence: p3, target: participle },
  ];
}

export function ipaForForm(verb: string, form: VerbForm, word: string) {
  return ipaFor(verb, form, word);
}
