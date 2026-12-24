/**
 * What's new, in easy English. The newest release comes first.
 * When a version with a new first entry goes live, the MIMO bot posts it once in #updates.
 * Write for learners: short lines, A1–A2 words, no code names.
 */
export type Release = {
  /** Never change a key once it is live: the bot posts each key only once. */
  key: string;
  title: string;
  summary: string;
  points: string[];
};

export const RELEASES: Release[] = [
  {
    key: "2026-12-24-arjensan",
    title: "Mimo’s friends help in The Dock",
    summary: "Mimo started this place. Now its four friends have names, and each one has a job.",
    points: ["JUSTO the badger keeps the rules. They are the same for everyone, and the first time is always a warning.", "LENTO the snail brings one new word every day.", "HOPO the frog asks you a question with it.", "DUKO the duck opens the watch rooms."],
  },
  {
    key: "2026-12-24-emoji-play",
    title: "Emoji jump out of the chat",
    summary: "Send one Mimo emoji without words. It jumps out of the message and plays on the screen.",
    points: ["The duck runs, the rocket snail flies, and love fills the screen with hearts.", "If a friend sends one too, the two meet and play: ball, tag, a dance or a hug.", "Tap a big emoji to see it again. Don’t want this? Turn it off in the emoji box or in the menu of The Dock."],
  },
  {
    key: "2026-12-24-moving-emoji",
    title: "Mimo is an emoji now, and it moves",
    summary: "24 new emoji with Mimo, the frog, the duck and the snail. We drew every one of them for you.",
    points: ["Press the smile in the message box and pick one, or type : and a word, like :love.", "Send it without words, and it is big.", "Use it as a reaction and in the chat of a watch room too."],
  },
  {
    key: "2026-12-24-categories",
    title: "The Dock is tidier",
    summary: "Channels stand in categories now, and every channel has its own menu.",
    points: ["Press a category to close it or open it.", "Right-click a channel, or press its three dots: mute it, mark it as read or copy its link.", "Some channels have slow mode. You wait a little between two messages."],
  },
  {
    key: "2026-12-24-bot-moderation",
    title: "The MIMO bot keeps the chat clean",
    summary: "The bot stops rude words, spam and adverts before anyone sees them.",
    points: ["If it stops your message, it tells only you why.", "After 3 stopped messages you can’t write for 10 minutes.", "Some normal words were stopped by mistake before. We fixed that."],
  },
  {
    key: "2026-12-24-quiet-hours",
    title: "Quiet hours",
    summary: "Study or sleep in peace. In quiet hours, The Dock shows no marks for new messages.",
    points: ["Press the name The Dock, then “Quiet hours”.", "Start it now, or choose your hours and days.", "Your messages wait for you. The marks come back after."],
  },
  {
    key: "2026-12-24-dock-menu",
    title: "A new picture and menu in The Dock",
    summary: "Mimo sits on a hill with a friend now. Press the name The Dock to open the menu.",
    points: ["Invite a friend with a link.", "Mark all messages as read, or see only channels with something new.", "Do you like the old picture more? Press “Change the picture”."],
  },
  {
    key: "2026-12-24-your-account",
    title: "Your card and badges",
    summary: "The Account page is new. It has your own Mimo card, 12 badges and your way so far.",
    points: ["Save your card as a picture and show it to a friend.", "See your first day, your best week and a calendar of your last weeks.", "Load your data back from a file, and sign out on your other devices."],
  },
  {
    key: "2026-12-24-write-a-letter",
    title: "Write us a letter",
    summary: "The Tell us page is a letter now. Press the flag at the top to open it.",
    points: ["Choose a picture: something is broken, an idea, a wrong word or something else.", "Small questions help you write.", "You decide what we send with your letter."],
  },
  {
    key: "2026-12-24-new-about",
    title: "A new About page",
    summary: "The page About MIMO has new pictures and shorter texts.",
    points: ["See how one word grows in four steps.", "See when a word comes back, and how many words each level has."],
  },
  {
    key: "2026-12-24-play-with-mimo",
    title: "Play with Mimo",
    summary: "You can hold Mimo now, move it and throw it.",
    points: [
      "Throw it up: it comes down with a parachute.",
      "Throw it down: it goes up with rockets.",
      "Throw it to the side or shake it: Mimo gets dizzy. You can catch it in the air too.",
      "Mimo wears a red hat now, and it is snowing on the pond. On national days Mimo holds the flag.",
    ],
  },
  {
    key: "2026-12-24-the-dock",
    title: "Welcome to The Dock",
    summary: "The chat and news page has its own name now: The Dock.",
    points: [
      "A dock is a place by the water. Boats stop there and people meet there.",
      "You find The Dock at the top of the menu.",
      "All channels and old links work as before.",
    ],
  },
  {
    key: "2026-12-24-pond-everywhere",
    title: "The pond is everywhere",
    summary: "Every page of MIMO now has the same look: sky, water and Mimo on its leaf.",
    points: [
      "Each page has its own thing on the water: a book, a treasure box, a lighthouse and more.",
      "Mimo has friends now: a frog, a duck and a snail. You can meet them after a session and in the chat.",
      "The first screen, the setup and the small windows are new too.",
      "Settings has a link to your account.",
    ],
  },
  {
    key: "2026-12-23-word-pond",
    title: "Welcome to the pond",
    summary: "The home page and the menus have a new look: sky at the top, water below.",
    points: [
      "Every word you start is a hot-air balloon.",
      "When you begin to forget a word, its balloon loses air. Study it and it flies again.",
      "Scroll down to go under the water. Mimo lives there with the fish.",
      "The sky changes: morning, day, evening and night.",
    ],
  },
  {
    key: "2026-12-23-mimo-home",
    title: "Mimo has a home",
    summary: "Scroll down on the home page. Under your meadow there is a small room.",
    points: ["Mimo has books, a lamp and a bed.", "At night, Mimo sleeps there.", "Can you find the book worm?"],
  },
  {
    key: "2026-12-23-pixel-mimo",
    title: "Say hi to Mimo",
    summary: "A little pixel helper lives on your home page now.",
    points: [
      "Mimo walks in your meadow and waters the words you begin to forget.",
      "Scroll down and Mimo flies with you.",
      "When your work is done, Mimo is happy. At night, Mimo sleeps.",
      "Tap Mimo. It talks!",
    ],
  },
  {
    key: "2026-12-23-word-meadow",
    title: "A new home page",
    summary: "Your words are flowers now. Learn more words and your meadow grows.",
    points: [
      "Every word you start is a flower.",
      "When you begin to forget a word, its flower hangs its head. Study it and it stands up again.",
      "The sky changes: morning, day, evening and night.",
      "See your week, your weakest words and how well you remember them.",
    ],
  },
  {
    key: "2026-12-23-simple-rooms",
    title: "Simpler watch rooms",
    summary: "Watch rooms are tidy now: first the video, then the chat.",
    points: [
      "To make a room you only need a name. Then choose: open or locked.",
      "The code and invitations are behind the person icon at the top.",
      "The settings icon is new: change the name, lock or open the room, and see who is inside.",
      "Your first video starts right after you add it.",
    ],
  },
  {
    key: "2026-12-23-make-a-room",
    title: "A new home for watch rooms",
    summary: "The new channel make-a-room is the place to make a room and find one.",
    points: [
      "Press Create a room, give it a name and choose: open or locked.",
      "Every member now sees every room in the list.",
      "Into an open room you go at once. For a locked room you need the code or an invitation.",
      "The old watch-together channel is closed. Now everyone can have their own room.",
    ],
  },
  {
    key: "2026-12-23-open-watch-rooms",
    title: "Watch rooms open to everyone",
    summary: "When you make a watch room, you can now open it to every member.",
    points: [
      "Open rooms show in everyone’s list. Press one to join, no invitation needed.",
      "Up to 30 people fit in an open room.",
      "Before you join, you see the name of the room and how many people are inside.",
      "Private rooms work as before.",
    ],
  },
  {
    key: "2026-12-23-watch-room-code",
    title: "Join a watch room with a code",
    summary: "Every private watch room now has a code that you can give to your friends.",
    points: [
      "The room admin sees the code in the room and can copy it, or a link.",
      "Your friend presses Join with a code in the community and types it.",
      "When the admin removes someone, the code changes.",
    ],
  },
  {
    key: "2026-12-23-private-watch-rooms",
    title: "Your own watch room",
    summary: "You can now open a private room and watch YouTube with only the people you choose.",
    points: [
      "Press Make a room in the community, give it a name and invite up to nine people.",
      "Nobody else can see the room, its videos or its messages.",
      "You choose: only you control the video, or everyone in the room.",
      "When you leave, the room closes and everything in it is deleted.",
    ],
  },
  {
    key: "2026-12-23-legal-texts",
    title: "Your data, your rights",
    summary: "MIMO now has a privacy notice, terms of use and community rules, in Turkish and English.",
    points: [
      "Privacy says what MIMO keeps, why, for how long, and what you can ask for.",
      "Terms of use and Community rules say what is fine and what isn’t. You must be 15 or older to have an account.",
      "If these texts change one day, we email you at least 30 days before.",
      "The guide How MIMO works now explains the community, the games and the watch room too.",
      "Find them all in Settings, under Help.",
    ],
  },
  {
    key: "2026-12-23-watch-together",
    title: "Watch videos together",
    summary: "A new room in the community: everyone sees the same YouTube video at the same moment.",
    points: [
      "Open watch-together in the channel list and press Watch together.",
      "Paste a YouTube link to suggest a video, and vote for the ones you like. A moderator looks at each video first.",
      "Talk in the chat next to the video, or send a quick reaction.",
      "Some videos have words to listen for. Tap a word to see what it means.",
      "If you pause, the others go on. One button brings you back to them.",
    ],
  },
  {
    key: "2026-12-23-polls-emoji",
    title: "Polls and more emoji",
    summary: "New ways to talk in the community chat.",
    points: [
      "Make a poll: press + next to the message box, then Poll. Write a question and up to 6 answers.",
      "There are many more emoji. Find one by its English word, or type : and a word, like :happy.",
      "See who gave a reaction: open the menu of the message.",
      "Mark a message as unread to read it later, or copy a link to it.",
      "Bold, italic and hidden text are now behind the + button too.",
    ],
  },
  {
    key: "2026-12-23-learn-in-chat",
    title: "Learn words in the chat",
    summary: "The community chat now helps you learn while you talk.",
    points: [
      "Tap any English word in a message to see its meaning and hear it. Add it to My words and it comes first in your next sessions.",
      "Open the menu of a message to suggest a correction. The writer sees both sentences and can say thank you.",
      "Every day MIMO asks a question with the word of the day. Answer in one sentence.",
      "Channels show how many messages are new, and you can see who is typing.",
      "Make your text bold or italic, or hide an answer until someone taps it. Press Aa.",
    ],
  },
  {
    key: "2026-12-22-new-menu",
    title: "A tidier menu on computers",
    summary: "The menu on the left is ready for more pages.",
    points: [
      "Click a group name, like Play, to close or open it. MIMO remembers it.",
      "The button next to the logo makes the menu small, with only icons.",
      "In the small menu, point at an icon to see its name.",
    ],
  },
  {
    key: "2026-12-22-speaking-end",
    title: "Speaking exam: end and leave",
    summary: "You can now end a speaking exam and leave the page with one button.",
    points: [
      "End exam shows the summary of all speakers.",
      "From the summary you can start a new exam, print it or leave.",
      "The back button asks first, so nobody leaves by mistake.",
    ],
  },
  {
    key: "2026-12-22-live-podium",
    title: "A new ending for the live game",
    summary: "The end of the live game now shows the winners one by one, on a podium.",
    points: [
      "Third place comes up first, then second, then the winner.",
      "The board also shows places four and five and the fastest hand.",
      "Every player sees their own place on their phone, like 12th of 30.",
    ],
  },
  {
    key: "2026-12-22-better-sessions",
    title: "Better daily sessions",
    summary: "Your daily session now teaches more new words and helps more when you make a mistake.",
    points: [
      "Every session keeps room for a few new words, even on busy review days.",
      "The words you are closest to forgetting come first.",
      "Writing today's new words is spread through the session, not all at the end.",
      "Miss a new word and you see its card again before you try once more.",
      "At the end you see the words to watch, and you can do one more round.",
      "Messages in #general are now deleted after 24 hours.",
    ],
  },
  {
    key: "2026-12-22-lofi-lounge",
    title: "A lofi room in the community",
    summary: "The community has a new voice channel, lofi-lounge, with calm music all day.",
    points: [
      "Tap lofi-lounge under Voice, and the music starts. You can stay on any channel.",
      "MIMO plays lofi music 24/7. There are no microphones, so nobody can talk.",
      "You can see who is listening. Change the volume or leave at the bottom left.",
      "Who made the music and sounds in MIMO is now on the Licences page in Settings.",
    ],
  },
  {
    key: "2026-12-22-profile-cards",
    title: "New profile cards",
    summary: "Profile cards in the community have a new look.",
    points: [
      "Tap a name to see a bigger card with the photo, roles and days with MIMO.",
      "If you sign in with Google, your Google photo shows on your card and next to your messages.",
      "Support tickets and direct messages are not in the chat any more.",
    ],
  },
  {
    key: "2026-12-21-speaking-exam",
    title: "Speaking exam on the board",
    summary: "A new page for speaking exams in class: each speaker draws their own question.",
    points: [
      "Open Speaking exam from the menu on the big screen.",
      "Every draw is fair, and one speaker never gets the same question twice.",
      "No names and no phones. It keeps working without internet.",
      "At the end, you can see and print a short summary.",
    ],
  },
  {
    key: "2026-12-21-live-sound",
    title: "Music in the live game",
    summary: "The live game now has music and sounds.",
    points: [
      "Music plays while players join, during each question and for the winners.",
      "You hear a tick in the last five seconds.",
      "Your phone makes a sound for a right or wrong answer.",
      "Tap the speaker at the top to turn sound off.",
    ],
  },
  {
    key: "2026-12-20-mute-channels",
    title: "Mute a channel",
    summary: "Too many messages? You can now mute any news or chat channel.",
    points: [
      "Open the channel and tap the bell at the top.",
      "A muted channel shows no new marks and sends you no notifications.",
      "Tap the bell again to hear from it again.",
      "Arjen can now write @all to tell everyone in a channel.",
    ],
  },
  {
    key: "2026-12-20-direct-messages",
    title: "Private messages and roles",
    summary: "Signed-in members can now send each other private messages, and some members get a coloured role.",
    points: [
      "Tap a name and choose Send a message request.",
      "You can only write after the other person says yes.",
      "Block or report anyone, or turn requests off in Direct messages.",
      "Helpers with a coloured name can keep the chat kind.",
    ],
  },
  {
    key: "2026-12-20-support",
    title: "Get help from the developer",
    summary: "Signed-in members can now open a support ticket and talk to Arjen in private.",
    points: [
      "Find #support on the News page, or Get help in Settings.",
      "Only you and Arjen can see your ticket.",
      "You get a notification when Arjen answers.",
      "Close it when your problem is solved.",
    ],
  },
  {
    key: "2026-12-20-community",
    title: "Chat with other learners",
    summary: "The News page has two new channels for signed-in members: #general and #english-practice.",
    points: [
      "Write messages, reply and react with emoji.",
      "Start a thread under a message to talk about it.",
      "Name someone with @ and they get a notification.",
      "Report or block anyone who isn’t kind.",
    ],
  },
  {
    key: "2026-12-20-word-of-the-day",
    title: "Word of the day",
    summary: "A new channel, #word-of-the-day. Every morning at 9 the MIMO bot shares one Oxford 3000 word.",
    points: [
      "See what it means, in English and Turkish.",
      "Read an example and listen to it.",
      "Learn how people use the word.",
      "A new word every day, never the same one twice.",
    ],
  },
  {
    key: "2026-12-20-delete-account",
    title: "Delete your account",
    summary: "You can now delete your MIMO account and all your data yourself.",
    points: [
      "Go to Account and find Delete my account.",
      "Type DELETE to say yes.",
      "Your words, answers, packs and reports go away for good.",
      "You leave the member list too.",
    ],
  },
  {
    key: "2026-12-20-members",
    title: "See who is here",
    summary: "The News page now shows who has MIMO open.",
    points: [
      "Developer, bot, verified members and guests each have a group.",
      "Tap a name to see their picture and how long they have been here.",
      "On a phone, open channels at the top left and members at the top right.",
      "Hidden news now goes away for everyone at once.",
    ],
  },
  {
    key: "2026-12-20-news-page",
    title: "A new News page",
    summary: "MIMO has a place for news now. You can find it in the menu.",
    points: [
      "#announcements: news from Arjen.",
      "#updates: this bot tells you what is new.",
      "On a phone it works like a chat app.",
      "On a computer the channels are on the left.",
    ],
  },
];

export type ReleaseEmbed = { title: string; summary: string; points: string[]; version?: string };

/** The card the bot posts, and the plain text that goes with it. */
export function releasePost(r: Release, version: string) {
  const embed: ReleaseEmbed = { title: r.title, summary: r.summary, points: r.points.slice(0, 8), ...(version ? { version } : {}) };
  return {
    channel: "updates" as const,
    body: `${r.title}. ${r.summary}`.slice(0, 4000),
    author_name: "MIMO",
    author_kind: "bot" as const,
    embed,
    release_key: r.key,
  };
}

/** Reads a stored card safely: anything odd is dropped. */
export function readEmbed(v: unknown): ReleaseEmbed | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.title !== "string" || !o.title.trim()) return null;
  const points = Array.isArray(o.points) ? o.points.filter((p): p is string => typeof p === "string" && p.trim() !== "").slice(0, 8) : [];
  return {
    title: o.title.slice(0, 120),
    summary: typeof o.summary === "string" ? o.summary.slice(0, 600) : "",
    points: points.map((p) => p.slice(0, 200)),
    version: typeof o.version === "string" ? o.version.slice(0, 20) : undefined,
  };
}
