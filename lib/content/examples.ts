import type { DetItem } from "./sample";

/**
 * Sample Read and Complete passages that anyone can try while the practice
 * module is closed. Written for A1-A2 learners; gaps are Oxford 3000 words.
 * Ids are negative and below the built-in samples, so they never clash with
 * server rows.
 */
export const EXAMPLE_PASSAGES: DetItem[] = [
  {
    id: -101, kind: "read_complete", cefr: "A1", setDate: null, answers: [], title: "My morning",
    body: "I get up at seven o'clock every [[day:1]]. First, I [[wash:2]] my face and brush my [[teeth:3]]. Then I eat [[breakfast:5]] with my sister. We usually have bread, [[cheese:3]] and tea. After that, I [[walk:2]] to school with my friends.",
  },
  {
    id: -102, kind: "read_complete", cefr: "A1", setDate: null, answers: [], title: "Our new flat",
    body: "We live in a small [[flat:2]] in the city centre. It has two [[bedrooms:4]], a kitchen and a [[bathroom:4]]. My [[favourite:5]] room is the kitchen because it is [[warm:2]] and bright. From the window, we can [[see:2]] a big park.",
  },
  {
    id: -103, kind: "read_complete", cefr: "A1", setDate: null, answers: [], title: "At the market",
    body: "On Saturdays, my mother and I [[go:1]] to the market. We [[buy:2]] fresh fruit and [[vegetables:5]]. The apples are red and [[sweet:3]]. A kilo of tomatoes is [[cheap:3]] there. We always [[carry:3]] two big bags home.",
  },
  {
    id: -104, kind: "read_complete", cefr: "A1", setDate: null, answers: [], title: "My best friend",
    body: "My best friend is [[called:3]] Ali. He is fifteen [[years:3]] old and he is very [[tall:2]]. He [[likes:3]] football and computer games. We [[often:3]] play together after school. He is [[funny:3]] and kind.",
  },
  {
    id: -105, kind: "read_complete", cefr: "A2", setDate: null, answers: [], title: "A rainy weekend",
    body: "Last weekend the [[weather:4]] was terrible. It [[rained:3]] all day on Saturday, so we [[stayed:3]] at home. My brother and I [[watched:4]] an old film and [[cooked:3]] pasta for dinner. On Sunday the sun came out and we [[decided:4]] to visit our grandparents.",
  },
  {
    id: -106, kind: "read_complete", cefr: "A2", setDate: null, answers: [], title: "Learning to swim",
    body: "When I was eight, I was [[afraid:3]] of the water. My father [[taught:3]] me to swim in a small lake near our village. At [[first:3]], I could only stay near the [[edge:2]]. After a few [[weeks:3]], I was able to swim across the lake [[without:4]] help.",
  },
  {
    id: -107, kind: "read_complete", cefr: "A2", setDate: null, answers: [], title: "A trip by train",
    body: "Travelling by train is [[slower:3]] than flying, but it is more [[comfortable:5]]. You can [[read:2]] a book, look out of the [[window:3]] or talk to other [[passengers:5]]. Many people also think that trains are [[better:3]] for the environment.",
  },
  {
    id: -108, kind: "read_complete", cefr: "A2", setDate: null, answers: [], title: "A new hobby",
    body: "This year I [[started:4]] to play the guitar. I [[practise:4]] for twenty minutes every evening. It was [[difficult:5]] at the beginning, and my fingers [[hurt:2]] a lot. Now I can [[play:2]] three simple songs, and my family [[enjoys:3]] listening to me.",
  },
];
