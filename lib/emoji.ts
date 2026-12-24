/**
 * The emoji the chat offers, each with an easy English word, so looking for one teaches the word.
 * Family friendly on purpose. The server allows the same list as reactions
 * (chat_reactions_emoji_check): when you add one here, add it there in a new migration.
 */
export type Emoji = { e: string; name: string };

const set = (s: string): Emoji[] =>
  s.split("|").map((x) => {
    const at = x.indexOf(" ");
    return { e: x.slice(0, at), name: x.slice(at + 1) };
  });

export const EMOJI_GROUPS: { title: string; list: Emoji[] }[] = [
  {
    title: "Faces",
    list: set(
      "😀 happy|😂 laughing|😊 smile|😍 love it|🥰 loved|😎 cool|🤔 thinking|😮 surprised|🤯 amazed|😅 nervous|😉 wink|😋 yummy|😜 silly|🤓 clever|🥳 party|😴 sleepy|🥱 bored|😢 sad|😭 crying|😡 angry|😱 scared|😳 shy|🤒 sick|🥶 cold|🥵 hot|🤗 hug|🤫 quiet|🙄 not again|😇 good|🤖 robot|👻 ghost",
    ),
  },
  {
    title: "Hands and hearts",
    list: set("👍 yes|👎 no|👏 well done|🙏 thank you|👋 hello|🙌 hooray|💪 strong|🤝 deal|👌 okay|🤞 good luck|👀 look|🧠 brain|❤️ heart|💙 blue heart|💚 green heart|💛 yellow heart|💔 broken heart"),
  },
  {
    title: "Animals and nature",
    list: set("🐶 dog|🐱 cat|🐰 rabbit|🦊 fox|🐻 bear|🐼 panda|🦁 lion|🐸 frog|🐵 monkey|🐔 chicken|🐧 penguin|🦉 owl|🐢 turtle|🐟 fish|🦋 butterfly|🐝 bee|🌳 tree|🌹 rose|🌞 sun|🌙 moon|⭐ star|🌈 rainbow|🔥 fire|⛄ snowman"),
  },
  {
    title: "Food",
    list: set("🍎 apple|🍌 banana|🍓 strawberry|🍉 watermelon|🍞 bread|🧀 cheese|🥚 egg|🍕 pizza|🍔 burger|🍦 ice cream|🍫 chocolate|🎂 cake|🍵 tea|☕ coffee|🥛 milk"),
  },
  {
    title: "Things and fun",
    list: set("🎉 celebrate|🎁 gift|🏆 winner|🎯 target|⚽ football|🏀 basketball|🎮 game|🎵 music|🎬 film|📚 books|📖 read|📝 write|💡 idea|⏰ alarm|📱 phone|💻 computer|🏠 house|🏫 school|🚗 car|🚌 bus|✈️ plane|🚀 rocket|🌍 world|💯 perfect|✅ correct|❌ wrong|❓ question"),
  },
];

export const ALL_EMOJI: Emoji[] = EMOJI_GROUPS.flatMap((g) => g.list);

/** Emoji whose word starts with the text come first, then those that have it anywhere. */
export function findEmoji(q: string, max = ALL_EMOJI.length): Emoji[] {
  const t = q.trim().toLowerCase();
  if (!t) return ALL_EMOJI.slice(0, max);
  const starts = ALL_EMOJI.filter((x) => x.name.startsWith(t));
  return [...starts, ...ALL_EMOJI.filter((x) => !starts.includes(x) && x.name.includes(t))].slice(0, max);
}

/** The ":hap" being typed just before the caret, or null. A time (10:30) or a link doesn't count. */
export function typingEmoji(text: string, caret: number): { start: number; query: string } | null {
  const m = /(?:^|[\s\ue800-\ue87f]):([a-z][a-z-]{1,19})$/i.exec(text.slice(0, caret));
  return m ? { start: caret - m[1].length - 1, query: m[1] } : null;
}
