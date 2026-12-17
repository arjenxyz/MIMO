import type { Entry, Pack } from "./types";

/**
 * Bundled sample content. Used when Supabase is not configured (local
 * development, previews) so every screen works. Must be reviewed by a person
 * before it is imported as an official pack.
 */

type Row = {
  lemma: string;
  pos: string;
  ipa: string;
  cefr: string;
  family: string[];
  confusables?: { lemma: string; tr: string }[];
  tr: string;
  en: string;
  hintTr?: string;
  collocations: string[];
  synonyms: string[];
  accepted?: string[];
  forms: string[];
  examples: { en: string; tr: string; form: string }[];
};

const rows: Row[] = [
  {
    lemma: "analyse", pos: "verb", ipa: "/ˈænəlaɪz/", cefr: "B1",
    family: ["analysis", "analyst", "analytical"],
    tr: "analiz etmek, çözümlemek", en: "to examine something in detail in order to understand it",
    collocations: ["analyse data", "analyse the results"], synonyms: ["examine", "study"],
    accepted: ["analyze"], forms: ["analyse", "analyses", "analysed", "analysing", "analyze", "analyzes", "analyzed", "analyzing"],
    examples: [
      { en: "The team analysed the data from 400 patients.", tr: "Ekip 400 hastanın verilerini analiz etti.", form: "analysed" },
      { en: "We need to analyse why the method failed.", tr: "Yöntemin neden başarısız olduğunu analiz etmemiz gerekiyor.", form: "analyse" },
    ],
  },
  {
    lemma: "approach", pos: "noun", ipa: "/əˈprəʊtʃ/", cefr: "B2",
    family: ["approachable"],
    tr: "yaklaşım", en: "a way of dealing with a problem or doing a task",
    collocations: ["a new approach", "take an approach"], synonyms: ["method", "way"],
    forms: ["approach", "approaches"],
    examples: [
      { en: "This study takes a different approach to the problem.", tr: "Bu çalışma soruna farklı bir yaklaşımla bakıyor.", form: "approach" },
      { en: "Both approaches have clear limitations.", tr: "İki yaklaşımın da belirgin sınırlılıkları var.", form: "approaches" },
    ],
  },
  {
    lemma: "assess", pos: "verb", ipa: "/əˈses/", cefr: "B2",
    family: ["assessment", "assessor"],
    tr: "değerlendirmek", en: "to judge the quality, size or value of something",
    collocations: ["assess the impact", "assess students"], synonyms: ["evaluate", "judge"],
    forms: ["assess", "assesses", "assessed", "assessing"],
    examples: [
      { en: "Students are assessed at the end of each term.", tr: "Öğrenciler her dönemin sonunda değerlendirilir.", form: "assessed" },
      { en: "It is too early to assess the impact of the new law.", tr: "Yeni yasanın etkisini değerlendirmek için henüz çok erken.", form: "assess" },
    ],
  },
  {
    lemma: "concept", pos: "noun", ipa: "/ˈkɒnsept/", cefr: "B2",
    family: ["conceptual", "conceptualise", "conception"],
    tr: "kavram", en: "an idea or principle connected with something abstract",
    collocations: ["a key concept", "the concept of"], synonyms: ["idea", "notion"],
    forms: ["concept", "concepts"],
    examples: [
      { en: "Entropy is a difficult concept for many first-year students.", tr: "Entropi, birçok birinci sınıf öğrencisi için zor bir kavramdır.", form: "concept" },
      { en: "The course introduces the basic concepts of economics.", tr: "Ders, ekonominin temel kavramlarını tanıtır.", form: "concepts" },
    ],
  },
  {
    lemma: "data", pos: "noun", ipa: "/ˈdeɪtə/", cefr: "A2",
    family: ["database", "dataset"],
    tr: "veri", en: "facts or information, especially when examined and used to find out things",
    collocations: ["collect data", "data analysis"], synonyms: ["information"],
    forms: ["data", "datum"],
    examples: [
      { en: "The data were collected over a period of two years.", tr: "Veriler iki yıllık bir süre boyunca toplandı.", form: "data" },
      { en: "There is not enough data to support this claim.", tr: "Bu iddiayı destekleyecek yeterli veri yok.", form: "data" },
    ],
  },
  {
    lemma: "define", pos: "verb", ipa: "/dɪˈfaɪn/", cefr: "B1",
    family: ["definition", "definite", "definitely"],
    tr: "tanımlamak", en: "to say or explain what the meaning of a word or idea is",
    collocations: ["clearly define", "define a term"], synonyms: ["describe", "explain"],
    forms: ["define", "defines", "defined", "defining"],
    examples: [
      { en: "Poverty is difficult to define precisely.", tr: "Yoksulluğu tam olarak tanımlamak zordur.", form: "define" },
      { en: "In this paper, the term is defined as a long-term change.", tr: "Bu makalede terim, uzun vadeli bir değişim olarak tanımlanmıştır.", form: "defined" },
    ],
  },
  {
    lemma: "contribute", pos: "verb", ipa: "/kənˈtrɪbjuːt/", cefr: "B2",
    family: ["contribution", "contributor"],
    confusables: [{ lemma: "distribute", tr: "dağıtmak" }],
    tr: "katkıda bulunmak, katkı sağlamak", en: "to help something happen or be successful",
    hintTr: "çoğunlukla contribute to kalıbıyla",
    collocations: ["contribute to", "contribute significantly"], synonyms: ["add to", "help"],
    forms: ["contribute", "contributes", "contributed", "contributing"],
    examples: [
      { en: "Several factors contributed to the fall in sales.", tr: "Satışlardaki düşüşe birkaç etken katkıda bulundu.", form: "contributed" },
      { en: "Every member of the group should contribute to the project.", tr: "Grubun her üyesi projeye katkı sağlamalı.", form: "contribute" },
    ],
  },
  {
    lemma: "establish", pos: "verb", ipa: "/ɪˈstæblɪʃ/", cefr: "B2",
    family: ["establishment", "established"],
    tr: "kurmak; kanıtlamak, ortaya koymak", en: "to start an organization, or to discover or prove the facts of something",
    collocations: ["establish a link", "well established"], synonyms: ["found", "prove"],
    forms: ["establish", "establishes", "established", "establishing"],
    examples: [
      { en: "The university was established in 1773.", tr: "Üniversite 1773'te kuruldu.", form: "established" },
      { en: "Researchers have not yet established a clear link between the two.", tr: "Araştırmacılar ikisi arasında henüz net bir bağlantı ortaya koyamadı.", form: "established" },
    ],
  },
  {
    lemma: "evidence", pos: "noun", ipa: "/ˈevɪdəns/", cefr: "A2",
    family: ["evident", "evidently"],
    confusables: [{ lemma: "evident", tr: "açık, belli" }],
    tr: "kanıt, delil", en: "facts or signs that show something is true",
    hintTr: "sayılamaz: a piece of evidence",
    collocations: ["strong evidence", "evidence of"], synonyms: ["proof"],
    forms: ["evidence"],
    examples: [
      { en: "There is strong evidence that sleep improves memory.", tr: "Uykunun hafızayı güçlendirdiğine dair güçlü kanıtlar var.", form: "evidence" },
      { en: "The author offers little evidence for this claim.", tr: "Yazar bu iddia için çok az kanıt sunuyor.", form: "evidence" },
    ],
  },
  {
    lemma: "identify", pos: "verb", ipa: "/aɪˈdentɪfaɪ/", cefr: "A2",
    family: ["identification", "identity", "identifiable"],
    tr: "belirlemek, tespit etmek", en: "to recognize or find something and say what it is",
    collocations: ["identify the cause", "identify problems"], synonyms: ["recognize", "find"],
    forms: ["identify", "identifies", "identified", "identifying"],
    examples: [
      { en: "The study identified three main risk factors.", tr: "Çalışma üç ana risk faktörü belirledi.", form: "identified" },
      { en: "It is important to identify the problem early.", tr: "Sorunu erken tespit etmek önemlidir.", form: "identify" },
    ],
  },
  {
    lemma: "indicate", pos: "verb", ipa: "/ˈɪndɪkeɪt/", cefr: "B1",
    family: ["indication", "indicator", "indicative"],
    tr: "göstermek, işaret etmek", en: "to show that something is true or exists",
    collocations: ["results indicate that", "clearly indicate"], synonyms: ["show", "suggest"],
    forms: ["indicate", "indicates", "indicated", "indicating"],
    examples: [
      { en: "The results indicate that the drug is safe.", tr: "Sonuçlar ilacın güvenli olduğunu gösteriyor.", form: "indicate" },
      { en: "Recent surveys indicated a fall in reading habits.", tr: "Son anketler okuma alışkanlığında bir düşüşe işaret etti.", form: "indicated" },
    ],
  },
  {
    lemma: "interpret", pos: "verb", ipa: "/ɪnˈtɜːprɪt/", cefr: "B2",
    family: ["interpretation", "interpreter"],
    tr: "yorumlamak", en: "to explain or decide what the meaning of something is",
    collocations: ["interpret the results", "interpret data"], synonyms: ["explain", "read"],
    forms: ["interpret", "interprets", "interpreted", "interpreting"],
    examples: [
      { en: "These figures should be interpreted with caution.", tr: "Bu rakamlar dikkatle yorumlanmalıdır.", form: "interpreted" },
      { en: "Students often interpret the poem in different ways.", tr: "Öğrenciler şiiri çoğu zaman farklı şekillerde yorumlar.", form: "interpret" },
    ],
  },
  {
    lemma: "method", pos: "noun", ipa: "/ˈmeθəd/", cefr: "A2",
    family: ["methodology", "methodical"],
    tr: "yöntem", en: "a particular way of doing something",
    collocations: ["research method", "teaching methods"], synonyms: ["approach", "technique"],
    forms: ["method", "methods"],
    examples: [
      { en: "We used a qualitative method to collect the data.", tr: "Verileri toplamak için nitel bir yöntem kullandık.", form: "method" },
      { en: "Traditional teaching methods are slowly changing.", tr: "Geleneksel öğretim yöntemleri yavaş yavaş değişiyor.", form: "methods" },
    ],
  },
  {
    lemma: "occur", pos: "verb", ipa: "/əˈkɜː/", cefr: "B1",
    family: ["occurrence"],
    tr: "meydana gelmek, olmak", en: "to happen, especially without being planned",
    collocations: ["occur naturally", "errors occur"], synonyms: ["happen"],
    forms: ["occur", "occurs", "occurred", "occurring"],
    examples: [
      { en: "Most accidents occur at home.", tr: "Kazaların çoğu evde meydana gelir.", form: "occur" },
      { en: "The error occurred during the second test.", tr: "Hata ikinci test sırasında meydana geldi.", form: "occurred" },
    ],
  },
  {
    lemma: "significant", pos: "adjective", ipa: "/sɪɡˈnɪfɪkənt/", cefr: "B2",
    family: ["significance", "significantly", "signify"],
    confusables: [{ lemma: "sufficient", tr: "yeterli" }],
    tr: "önemli, kayda değer; anlamlı", en: "large or important enough to have an effect or be noticed",
    collocations: ["statistically significant", "a significant increase"], synonyms: ["substantial", "important"],
    forms: ["significant"],
    examples: [
      { en: "The study found a statistically significant difference between the groups.", tr: "Çalışma gruplar arasında istatistiksel olarak anlamlı bir fark buldu.", form: "significant" },
      { en: "There has been a significant increase in prices.", tr: "Fiyatlarda kayda değer bir artış oldu.", form: "significant" },
    ],
  },
  {
    lemma: "theory", pos: "noun", ipa: "/ˈθɪəri/", cefr: "B1",
    family: ["theoretical", "theorist", "theorize"],
    tr: "kuram, teori", en: "a set of ideas intended to explain something",
    collocations: ["in theory", "a theory of"], synonyms: ["hypothesis"],
    forms: ["theory", "theories"],
    examples: [
      { en: "Darwin's theory of evolution changed biology.", tr: "Darwin'in evrim kuramı biyolojiyi değiştirdi.", form: "theory" },
      { en: "In theory, the plan should work.", tr: "Teoride plan işe yaramalı.", form: "theory" },
    ],
  },
];

export const SAMPLE_ENTRIES: Entry[] = rows.map((r) => ({
  id: `sample:${r.lemma}`,
  lemma: r.lemma,
  pos: r.pos,
  ipa: r.ipa,
  cefr: r.cefr,
  family: r.family,
  confusables: r.confusables ?? [],
  quality: "sample",
  senses: [
    {
      id: `sample:${r.lemma}#1`,
      position: 1,
      tr: r.tr,
      en: r.en,
      collocations: r.collocations,
      synonyms: r.synonyms,
      accepted: r.accepted ?? [],
      forms: r.forms,
      hintTr: r.hintTr,
      hasRecall: true,
      examples: r.examples,
    },
  ],
}));

export const SAMPLE_PACK: Pack = {
  id: "sample-oxford3000",
  name: "Oxford 3000 · sample",
  description: "16 words from the Oxford 3000 list. Sample content.",
  color: "#2b44d6",
  kind: "official",
  version: 1,
  count: SAMPLE_ENTRIES.length,
  updatedAt: "2026-12-15T00:00:00Z",
  senseIds: SAMPLE_ENTRIES.map((e) => e.senses[0].id),
  entries: SAMPLE_ENTRIES,
};

/** Earlier sample packs. Devices that still hold one get the current sample instead. */
export const RETIRED_SAMPLES = ["sample-awl"];

export type DetItem = {
  id: number;
  kind: "read_complete" | "listen_type";
  title: string | null;
  body: string;
  answers: string[];
  cefr: string | null;
  setDate: string | null;
};

export const SAMPLE_DET: DetItem[] = [
  {
    id: -1, kind: "read_complete", title: "Sleep and memory", cefr: "B2", setDate: null, answers: [],
    body: "Scientists have long [[known:3]] that sleep plays a role in memory. A recent [[study:2]] found that students who slept [[after:2]] learning new words remembered [[more:2]] of them a week later. The [[researchers:5]] believe that the brain [[replays:3]] new information during deep sleep.",
  },
  {
    id: -2, kind: "read_complete", title: "Urban trees", cefr: "B2", setDate: null, answers: [],
    body: "Trees can lower [[temperatures:5]] in cities by several degrees. They [[provide:3]] shade and release water [[into:2]] the air. Many city [[councils:4]] now plant trees as a [[cheap:2]] way to [[reduce:3]] the effects of summer heat.",
  },
  {
    id: -3, kind: "read_complete", title: "Learning a second language", cefr: "B1", setDate: null, answers: [],
    body: "Learning a second language [[takes:2]] time and regular practice. Short daily [[sessions:3]] are often more [[effective:4]] than long ones once a week. [[Reading:3]] and listening also [[help:2]] learners meet new [[words:2]] in context.",
  },
  ...[
    "The results of the study were published last year.",
    "Most students prefer to study in the library.",
    "The lecture starts at nine in the morning.",
    "Please submit your assignment before Friday.",
    "This theory is supported by strong evidence.",
    "The data were collected from three different hospitals.",
  ].map((body, i) => ({ id: -10 - i, kind: "listen_type" as const, title: null, body, answers: [body], cefr: "B1", setDate: null })),
];
