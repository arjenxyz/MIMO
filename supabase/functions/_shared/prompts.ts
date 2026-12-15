import type { DraftEntry, GroundSense } from "./validate.ts";

export function entryPrompt(lemma: string, ground: GroundSense[]): string {
  const list = ground.map((g, i) => `${i + 1}. (${g.pos}) ${g.definition}`).join("\n");
  return `You write entries for a learner's dictionary for Turkish university students.

Word: "${lemma}"

Dictionary senses (from an open dictionary). Use ONLY these. Do not add a sense that is not listed:
${list}

Choose at most 3 senses: the ones most frequent in academic and general texts, most frequent first.
If two listed senses translate to the same Turkish, merge them into one.

For each chosen sense give:
- "tr": short Turkish equivalent(s) a dictionary would give, comma separated, max 6 words.
- "en": a plain English definition, max 18 words.
- "examples": 2 natural sentences from academic or campus life, 8 to 22 words each, each with "tr" (natural Turkish translation) and "form" (the exact form of "${lemma}" used in the sentence).
- "collocations": up to 3 very common collocations containing the word. Leave empty if unsure.
- "synonyms": up to 3 single-word synonyms for this sense. Leave empty if unsure.

Also give "pos" (noun, verb, adjective, adverb), "ipa" (British, slashes), "cefr" (A1..C2), "family" (up to 5 real derived words), "forms" (all inflected forms of the word).

Return JSON only: {"lemma":"${lemma}","pos":"","ipa":"","cefr":"","family":[],"forms":[],"senses":[{"tr":"","en":"","collocations":[],"synonyms":[],"examples":[{"en":"","tr":"","form":""}]}]}`;
}

export function judgePrompt(entry: DraftEntry): string {
  return `You are checking a learner's dictionary entry written by someone else. Be strict: a wrong entry is worse than a missing one.
For every item answer "ok" only if you are certain it is correct and natural; "doubtful" if not certain; "wrong" if it is wrong.

Check:
- meaning: is "tr" a correct Turkish equivalent of this English sense, and does "en" define the same sense?
- each example: grammatical, natural, uses the word in THIS sense, and "tr" is a faithful translation.
- each collocation: a real, common collocation in English.
- each synonym: really a synonym in this sense.
- each family word: a real English word derived from "${entry.lemma}".

Entry:
${JSON.stringify(entry, null, 1)}

Return JSON only:
{"senses":[{"meaning":"ok","examples":["ok"],"collocations":["ok"],"synonyms":["ok"]}],"family":["ok"]}
with one item per sense, example, collocation, synonym and family word, in the same order.`;
}

export function passagePrompt(count: number, avoid: string[], words: string[] = []): string {
  const list = words.length
    ? `Build each passage around words from this Oxford 3000 list (B1-B2): ${words.join(", ")}.
Use at least 5 of these words in each passage, and make at least 4 of the gaps from them (a plural or past form is fine).
Every other gap must also be a common word from the Oxford 3000.
`
    : "";
  return `Write ${count} short reading passages for an English test task called "read and complete", for Turkish university students at B1-B2 level.
Each passage: 3 to 5 sentences, 60 to 110 words, factual and neutral, on a different everyday academic topic (science, society, health, technology, history, education).
Avoid these topics: ${avoid.join(", ") || "none"}.
${list}Mark 6 to 9 words for the learner to complete as [[word:n]] where n is how many first letters are shown (about half the word, at least 1, less than the word length).
Choose content words and function words that can be guessed from context. Never mark names or numbers.
Return JSON only: [{"title":"","body":"","topic":""}]`;
}

export function sentencesPrompt(count: number): string {
  return `Write ${count} English sentences for a "listen and type" exercise for Turkish university students at B1-B2 level.
Each sentence: 7 to 15 words, natural, about university life, study or everyday academic topics, no names, no numbers written as digits, ends with a full stop.
Return JSON only: ["..."]`;
}
