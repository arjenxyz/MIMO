"use client";

import { waitText } from "@/lib/dock";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  EMOJIS,
  MAX_LENGTH,
  MESSAGE_COLUMNS,
  chatError,
  countReactions,
  mentionedIds,
  previewText,
  readCorrection,
  hasAll,
  hasWords,
  readPoll,
  readQuestion,
  richParts,
  typingLine,
  typingMention,
  wordTokens,
  wrapSelection,
  type ChatChannel,
  type ChatMessage,
  type ChatNotification,
  type MemberRole,
  type PollVote,
  type Question,
  type Reaction,
  type ReactionCount,
  type RichPart,
  type Role,
  topRole,
} from "@/lib/chat";
import { Icon } from "../ui/Icon";
import { useMutedList } from "@/lib/mutes";
import { useQuiet } from "@/lib/quiet";
import { chatSeenAt, markChatSeen, markChatUnread } from "@/lib/chatUnread";
import { useTyping } from "@/lib/chatTyping";
import { ConfirmModal, Modal, ModalHead } from "../ui/Modal";
import { roleColor, type Account } from "./Members";
import { useAccounts } from "@/lib/accounts";
import { dropMessage, listenToChat, putMessage, readUpTo } from "@/lib/chatFeed";
import { onReturn } from "@/lib/onReturn";
import { Friends, PixelFriend } from "../ui/pond/PixelFriend";
import { BotAvatar } from "./BotAvatar";
import { BotNote } from "./BotNote";
import { botNote, readBlocked } from "@/lib/bot";
import { readWatch } from "@/lib/watch";
import { AnyEmoji, Emote, EmoteText, IN_LINE } from "./Emote";
import { EmoteBox } from "./EmoteBox";
import { EmojiPicker } from "./EmojiPicker";
import { PollCard, PollModal } from "./Poll";
import { findEmoji, typingEmoji } from "@/lib/emoji";
import { emoteIn, emoteLabel, emoteSize, findEmotes, fromBox, putEmoji, toBox, withoutEmotes } from "@/lib/emoteNames";
import { CorrectionCard, CorrectionModal } from "./Correction";
import { WordPicker, WordSheet } from "./WordSheet";

/** The writer's account; empty for the bot, which has none. */
const by = (m: { author_id: string | null }) => m.author_id ?? "";

type Sb = ReturnType<typeof createClient>;
const client = (): Sb | null => {
  try {
    return createClient();
  } catch {
    return null;
  }
};

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
function dayLabel(d: Date) {
  const now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return "today";
  if (sameDay(d, y)) return "yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}
const timeLabel = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

type Reply = { id: number; thread_root: number; embed: unknown };
const withReaction = (list: Reaction[], r: Reaction, on: boolean): Reaction[] => {
  const same = (x: Reaction) => x.message_id === r.message_id && x.user_id === r.user_id && x.emoji === r.emoji;
  if (on) return list.some(same) ? list : [...list, { message_id: r.message_id, user_id: r.user_id, emoji: r.emoji }];
  return list.filter((x) => !same(x));
};

function Face({ name, pic, size = 40 }: { name: string; pic: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  return pic && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={pic} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-hl font-serif font-bold uppercase text-ink" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {Array.from(name)[0] ?? "?"}
    </span>
  );
}

/** What a screen reader says for a reaction. */
const sayEmoji = (e: string) => {
  const x = emoteIn(e);
  return x ? emoteLabel(x) : e;
};

/** Hidden text: covered until it is tapped, for answers and endings. */
function Spoiler({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (open) return <span className="rounded bg-ink/[0.08] px-0.5">{children}</span>;
  const show = (e: React.SyntheticEvent) => {
    e.preventDefault();
    setOpen(true);
  };
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label="Hidden text. Show it"
      title="Tap to show"
      onClick={show}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && show(e)}
      className="cursor-pointer rounded bg-ink px-0.5 hover:bg-ink/80"
    >
      <span aria-hidden="true" className="invisible">
        {children}
      </span>
    </span>
  );
}

function Parts({ parts, size = 32 }: { parts: RichPart[]; size?: number }) {
  return (
    <>
      {parts.map((p, i) => {
        switch (p.kind) {
          case "link":
            return (
              <a key={i} href={p.text} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-co underline decoration-co/40 underline-offset-2 hover:decoration-co">
                {p.text}
              </a>
            );
          case "mention":
            return (
              <span key={i} className="rounded bg-co/10 px-0.5 font-medium text-co">
                {p.text}
              </span>
            );
          case "emote":
            return <Emote key={i} e={p.emote} size={size} className={size > 32 ? "mr-1 align-bottom" : IN_LINE} />;
          case "code":
            return (
              <code key={i} className="rounded bg-ink/[0.07] px-1 py-px font-mono text-[14.5px]">
                {p.text}
              </code>
            );
          case "bold":
            return (
              <strong key={i} className="font-bold">
                <Parts parts={p.parts} />
              </strong>
            );
          case "italic":
            return (
              <em key={i}>
                <Parts parts={p.parts} />
              </em>
            );
          case "strike":
            return (
              <s key={i}>
                <Parts parts={p.parts} />
              </s>
            );
          case "spoiler":
            return (
              <Spoiler key={i}>
                <Parts parts={p.parts} />
              </Spoiler>
            );
          default:
            return (
              <span key={i}>
                {wordTokens(p.text).map((t, k) =>
                  t.word ? (
                    <span key={k} data-word={t.text} className="cursor-pointer rounded-sm decoration-co/60 decoration-dotted underline-offset-4 hover:underline">
                      {t.text}
                    </span>
                  ) : (
                    t.text
                  ),
                )}
              </span>
            );
        }
      })}
    </>
  );
}

/** Message text. A tap on an English word opens its dictionary card; "Look up a word" in the menu does the same from the keyboard. */
function Text({ text, onWord }: { text: string; onWord: (word: string) => void }) {
  return (
    <p
      onClick={(e) => {
        const w = (e.target as HTMLElement).closest<HTMLElement>("[data-word]")?.dataset.word;
        if (w) onWord(w);
      }}
      className="whitespace-pre-wrap break-words text-[16px] leading-relaxed text-ink">
      <Parts parts={richParts(text)} size={emoteSize(text)} />
    </p>
  );
}

/** The bot's question of the day: the word, what it means, and a way to answer in the thread. */
function QuestionCard({ q, answers, onWord, onAnswer }: { q: Question; answers: number; onWord: (word: string) => void; onAnswer?: () => void }) {
  return (
    <div className="mt-1.5 max-w-[560px] overflow-hidden rounded-lg bg-soft">
      <div className="flex">
        <span className="w-1 shrink-0 bg-hl" aria-hidden="true" />
        <div className="min-w-0 flex-1 px-3.5 py-3 md:px-4">
          <p className="text-[14px] first-letter:uppercase leading-none text-co">question of the day</p>
          <h3 className="headword mt-2 text-[20px] leading-snug md:text-[22px]">{q.prompt}</h3>
          <p className="mt-2 text-[14.5px] leading-snug text-mute">
            <button type="button" onClick={() => onWord(q.word)} className="tap font-semibold text-co underline decoration-co/40 underline-offset-2">
              {q.word}
            </button>
            {q.meaning && <>: {q.meaning}</>}
            {q.meaning_tr && <span lang="tr"> ({q.meaning_tr})</span>}
          </p>
          {onAnswer && (
            <button type="button" onClick={onAnswer} className="press tap mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-co px-4 text-[15px] font-semibold text-white">
              <Icon name="edit" size={16} />
              {answers ? `Answer (${answers} so far)` : "Be the first to answer"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The line over the first message you haven't read. */
function NewLine() {
  return (
    <div className="my-2 flex items-center gap-2" role="separator" aria-label="New messages">
      <span className="h-px flex-1 bg-co/50" />
      <span className="text-[14px] first-letter:uppercase leading-none text-co">new</span>
    </div>
  );
}

/** "Ayla is typing…". The line keeps its height, so the message box doesn't jump. */
function TypingLine({ names }: { names: string[] }) {
  return (
    <p aria-live="polite" className="flex h-5 items-center gap-1.5 truncate px-1 text-[12.5px] text-mute">
      {names.length > 0 && (
        <>
          <span className="inline-flex gap-0.5" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-co motion-reduce:animate-none" style={{ animationDelay: `${i * 200}ms` }} />
            ))}
          </span>
          <span className="truncate">{typingLine(names)}</span>
        </>
      )}
    </p>
  );
}

type Actions = {
  me: string;
  roleOf: (id: string) => Role | null;
  devIds: Set<string>;
  blocked: Set<string>;
  reactions: Map<number, ReactionCount[]>;
  /** "Ayla, Bora": who gave this emoji. */
  whoReacted: (id: number, emoji: string) => string;
  votes: Map<number, PollVote[]>;
  vote: (m: ChatMessage, choice: number) => void;
  endPoll: (m: ChatMessage) => void;
  nameOf: (id: string) => string;
  canModerate: boolean;
  threadCount: Map<number, number>;
  byId: Map<number, ChatMessage>;
  react: (m: ChatMessage, emoji: string) => void;
  reply: (m: ChatMessage) => void;
  openThread: (m: ChatMessage) => void;
  menu: (m: ChatMessage) => void;
  profile: (id: string) => void;
  showBlocked: Set<number>;
  reveal: (id: number) => void;
  editing: { id: number; body: string } | null;
  setEditing: (e: { id: number; body: string } | null) => void;
  saveEdit: () => void;
  highlight: number | null;
  word: (word: string) => void;
  thank: (m: ChatMessage) => void;
  /** Messages with at least one correction in their thread. */
  corrected: Set<number>;
  /** Written to this member: a reply to them, their @name, or @all from the developer or a moderator. */
  forMe: (m: ChatMessage) => "reply" | "mention" | "all" | null;
  /** The writer's picture now (their Google picture), so older messages show it too. */
  picOf: (m: ChatMessage) => string | null;
};

/** "You are muted until 18:23.", with the day when it is not today. */
function mutedText(until: string): string {
  const at = new Date(until);
  const today = at.toDateString() === new Date().toDateString();
  return `You are muted until ${at.toLocaleString("en-GB", { ...(today ? {} : { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit" })}.`;
}

/** MIMO's own mark for a message written to you: a pen line down the side and a hand-written note. */
function ForYou({ kind }: { kind: "reply" | "mention" | "all" }) {
  return (
    <>
      <svg aria-hidden="true" viewBox="0 0 8 100" preserveAspectRatio="none" className="pointer-events-none absolute left-0.5 top-1.5 h-[calc(100%-0.75rem)] w-2 overflow-visible text-co">
        <path
          className="scribble-draw"
          pathLength={1}
          d="M4 2C6.5 11 1.5 19 4 28s2.5 17 0 26-2.5 17 0 26 2 13 0 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="pointer-events-none absolute right-2 top-1 hidden items-center gap-1 text-[14px] first-letter:uppercase leading-none text-co sm:inline-flex md:right-10">
        <svg aria-hidden="true" viewBox="0 0 24 14" className="h-3 w-5 overflow-visible">
          <path d="M2 10c5-1 9-5 13-6.5M15 3.5l-3.4-1M15 3.5l-1 3.3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {kind === "all" ? "for everyone" : kind === "reply" ? "a reply to you" : "for you"}
      </span>
    </>
  );
}

function Line({ m, prev, a, inThread = false, firstNew = false }: { m: ChatMessage; prev: ChatMessage | undefined; a: Actions; inThread?: boolean; firstNew?: boolean }) {
  const at = new Date(m.created_at);
  const prevAt = prev ? new Date(prev.created_at) : null;
  const newDay = !prevAt || !sameDay(at, prevAt);
  const grouped = !newDay && !firstNew && prev && by(prev) === by(m) && !m.reply_to && at.getTime() - prevAt!.getTime() < 7 * 60_000;
  const dev = a.devIds.has(by(m));
  const role = dev ? null : a.roleOf(by(m));
  const hiddenByBlock = a.blocked.has(by(m)) && !a.showBlocked.has(m.id);
  const replied = m.reply_to ? a.byId.get(m.reply_to) : undefined;
  const reacts = a.reactions.get(m.id) ?? [];
  const replies = a.threadCount.get(m.id) ?? 0;
  const mine = a.forMe(m);
  const bot = m.author_id === null;
  const fix = readCorrection(m.embed);
  const question = readQuestion(m.embed);
  const poll = readPoll(m.embed);
  const film = readWatch(m.embed);
  return (
    <li id={`chat-${m.id}`}>
      {newDay && (
        <div className="my-4 flex items-center gap-3" role="separator" aria-label={dayLabel(at)}>
          <span className="h-px flex-1 bg-line" />
          <span className="text-[12px] font-semibold text-mute">{dayLabel(at)}</span>
          <span className="h-px flex-1 bg-line" />
        </div>
      )}
      {firstNew && <NewLine />}
      <article
        className={`group relative rounded-md px-1.5 py-1 md:px-2 ${grouped && !mine ? "" : "mt-2"} ${mine ? "rounded-xl bg-co/[0.05] pl-3 hover:bg-co/[0.08] md:pl-3.5" : "hover:bg-ink/[0.025]"} ${a.highlight === m.id ? "bg-hl/50" : ""} ${m.pinned && !inThread && !mine ? "shadow-[inset_3px_0_0_rgb(var(--co))]" : ""}`}
      >
        {mine && <ForYou kind={mine} />}
        {fix ? null : replied !== undefined || m.reply_to ? (
          <p className="mb-0.5 ml-[46px] flex min-w-0 items-center gap-1.5 text-[13px] text-mute md:ml-[52px]">
            <Icon name="reply" size={13} className="shrink-0 -scale-x-100" />
            {replied ? (
              <button type="button" onClick={() => document.getElementById(`chat-${replied.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" })} className="flex min-w-0 items-center gap-1 hover:text-ink">
                <span className="shrink-0 font-semibold">@{replied.author_name}</span>
                <span className="truncate">{a.blocked.has(by(replied)) ? "Blocked message" : <EmoteText text={previewText(replied.body)} line />}</span>
              </button>
            ) : (
              <span className="italic">Original message not shown</span>
            )}
          </p>
        ) : null}
        <div className="flex gap-2.5 md:gap-3">
          {grouped ? (
            <span className="w-[38px] shrink-0 pt-1 text-right text-[11px] tabular-nums text-mute opacity-0 group-hover:opacity-100">{timeLabel(at)}</span>
          ) : bot ? (
            <BotAvatar name={m.author_name} />
          ) : (
            <button type="button" onClick={() => a.profile(by(m))} className="tap h-[38px] shrink-0 rounded-full" aria-label={`${m.author_name}’s profile`}>
              <Face name={m.author_name} pic={a.picOf(m)} size={38} />
            </button>
          )}
          <div className="min-w-0 flex-1">
            {!grouped && (
              <p className="flex flex-wrap items-center gap-x-2 leading-tight">
                {bot ? (
                  <>
                    <span className="font-semibold text-co">{m.author_name}</span>
                    <span className="inline-flex items-center gap-0.5 rounded bg-co px-1 text-[10.5px] font-bold uppercase leading-[16px] tracking-wide text-white">
                      <Icon name="check" size={11} />
                      bot
                    </span>
                  </>
                ) : (
                <button
                  type="button"
                  onClick={() => a.profile(by(m))}
                  className={`font-semibold hover:underline ${dev ? "text-co" : role ? "role-name" : "text-ink"}`}
                  style={roleColor(role)}
                >
                  {m.author_name}
                </button>
                )}
                {dev && <span className="rounded-md bg-co px-1.5 py-px text-[11px] font-semibold uppercase tracking-wide text-white">developer</span>}
                {role && (
                  <span className="rounded-md px-1.5 py-px text-[11px] font-semibold uppercase tracking-wide text-white" style={{ backgroundColor: role.color }}>
                    {role.name}
                  </span>
                )}
                <time dateTime={m.created_at} className="text-[12.5px] text-mute">
                  {timeLabel(at)}
                </time>
                {m.pinned && !inThread && (
                  <span className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-co">
                    <Icon name="pin" size={12} /> pinned
                  </span>
                )}
              </p>
            )}
            {hiddenByBlock ? (
              <p className="text-[14px] italic text-mute">
                Blocked message.{" "}
                <button type="button" onClick={() => a.reveal(m.id)} className="tap font-semibold not-italic text-co">
                  Show
                </button>
              </p>
            ) : a.editing?.id === m.id ? (
              <div className="mt-1">
                <EmoteBox
                  value={toBox(a.editing.body)}
                  onText={(next) => a.setEditing({ id: m.id, body: fromBox(next) })}
                  autoFocus
                  onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") a.setEditing(null);
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      a.saveEdit();
                    }
                  }}
                  rows={3}
                  max={MAX_LENGTH}
                  aria-label="Edit message"
                  className="rounded-xl border-2 border-line bg-paper px-3 py-2 text-[16px] outline-none focus:border-co"
                />
                <div className="mt-1 flex gap-3 text-[14px]">
                  <button type="button" onClick={a.saveEdit} className="tap font-semibold text-co">
                    Save
                  </button>
                  <button type="button" onClick={() => a.setEditing(null)} className="tap text-mute hover:text-ink">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                {fix ? (
                  <CorrectionCard c={fix} body={m.body} canThank={Boolean(a.byId.get(fix.of) && a.byId.get(fix.of)!.author_id === a.me)} onThank={() => a.thank(m)} />
                ) : question ? (
                  <QuestionCard q={question} answers={replies} onWord={a.word} onAnswer={inThread ? undefined : () => a.openThread(m)} />
                ) : film ? (
                  <div className="mt-1 max-w-[480px] rounded-xl bg-soft px-3.5 py-2.5">
                    <p className="flex items-center gap-1.5 text-[14px] first-letter:uppercase leading-none text-co">
                      <Icon name="play" size={14} />
                      now playing
                    </p>
                    <p className="mt-1.5 break-words text-[15.5px] font-semibold leading-snug">{film.title}</p>
                    {film.words.length > 0 && (
                      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-[14.5px] text-mute">
                        Listen for:
                        {film.words.map((x) => (
                          <button key={x} type="button" onClick={() => a.word(x)} className="tap font-semibold text-co hover:underline">
                            {x}
                          </button>
                        ))}
                      </p>
                    )}
                  </div>
                ) : poll ? (
                  <PollCard
                    question={m.body}
                    poll={poll}
                    votes={a.votes.get(m.id) ?? []}
                    me={a.me}
                    nameOf={a.nameOf}
                    canEnd={by(m) === a.me || a.canModerate}
                    onVote={(c) => a.vote(m, c)}
                    onEnd={() => a.endPoll(m)}
                  />
                ) : (
                  <Text text={m.body} onWord={a.word} />
                )}
                {m.edited_at && <span className="text-[12px] text-mute">(edited)</span>}
              </>
            )}
            {(reacts.length > 0 || (replies > 0 && !inThread)) && !hiddenByBlock && (
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {reacts.map((r) => (
                  <button
                    key={r.emoji}
                    type="button"
                    onClick={() => a.react(m, r.emoji)}
                    aria-pressed={r.mine}
                    aria-label={`${sayEmoji(r.emoji)} ${r.count}: ${a.whoReacted(m.id, r.emoji)}`}
                    title={a.whoReacted(m.id, r.emoji)}
                    className={`tap inline-flex h-7 items-center gap-1 rounded-full px-2 text-[13px] tabular-nums ${r.mine ? "bg-co/10 text-co ring-1 ring-co/50" : "bg-soft text-ink hover:bg-line"}`}
                  >
                    <span className="text-[15px] leading-none">
                      <AnyEmoji e={r.emoji} size={24} />
                    </span>
                    {r.count}
                  </button>
                ))}
                {replies > 0 && !inThread && (
                  <button type="button" onClick={() => a.openThread(m)} className="tap inline-flex h-7 items-center gap-1 rounded-full px-2 text-[13px] font-semibold text-co hover:bg-co/10">
                    <Icon name="thread" size={15} />
                    {replies === 1 ? "1 reply" : `${replies} replies`}
                    {a.corrected.has(m.id) && <span className="font-medium text-mute">· with a correction</span>}
                  </button>
                )}
              </div>
            )}
          </div>
          {/* A phone has no hover, so its menu button is always there. */}
          {a.editing?.id !== m.id && (
            <button type="button" onClick={() => a.menu(m)} aria-label="Message options" className="tap -mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-mute hover:bg-soft md:hidden">
              <Icon name="more" size={22} />
            </button>
          )}
        </div>
        {a.editing?.id !== m.id && (
          <div className="absolute -top-3.5 right-2 hidden gap-0.5 rounded-lg bg-paper p-0.5 shadow-[0_2px_10px_rgb(var(--ink)/0.12)] md:group-focus-within:flex md:group-hover:flex">
            {EMOJIS.slice(0, 3).map((e) => (
              <button key={e} type="button" onClick={() => a.react(m, e)} aria-label={`React ${e}`} className="tap grid h-8 w-8 place-items-center rounded-lg text-[16px] hover:bg-soft">
                {e}
              </button>
            ))}
            <button type="button" onClick={() => a.reply(m)} aria-label="Reply" title="Reply" className="tap grid h-8 w-8 place-items-center rounded-lg hover:bg-soft">
              <Icon name="reply" size={16} />
            </button>
            {!inThread && (
              <button type="button" onClick={() => a.openThread(m)} aria-label="Start a thread" title="Thread" className="tap grid h-8 w-8 place-items-center rounded-lg hover:bg-soft">
                <Icon name="thread" size={16} />
              </button>
            )}
            <button type="button" onClick={() => a.menu(m)} aria-label="More" title="More" className="tap grid h-8 w-8 place-items-center rounded-lg hover:bg-soft">
              <Icon name="more" size={20} />
            </button>
          </div>
        )}
      </article>
    </li>
  );
}

type SavedDraft = { text: string; picked: { id: string; name: string }[] };
const draftKeyOf = (id: string) => `mimo.chatDraft.${id}`;
function readDraft(id: string): SavedDraft {
  try {
    const v = JSON.parse(sessionStorage.getItem(draftKeyOf(id)) ?? "null") as Partial<SavedDraft> | null;
    if (v && typeof v.text === "string") return { text: toBox(v.text.slice(0, MAX_LENGTH)), picked: Array.isArray(v.picked) ? v.picked : [] };
  } catch {}
  return { text: "", picked: [] };
}

const MARKS = [
  { mark: "**", label: "Bold", sample: "B", look: "font-bold" },
  { mark: "*", label: "Italic", sample: "I", look: "italic font-serif" },
  { mark: "~~", label: "Cross out", sample: "S", look: "line-through" },
  { mark: "`", label: "Code", sample: "</>", look: "font-mono text-[12px]" },
  { mark: "||", label: "Hide until tapped", sample: "", look: "" },
];

/** The message box, with @ to name someone and a line for the message being answered. */
function Composer({
  placeholder,
  accounts,
  me,
  replyTo,
  onCancelReply,
  onSend,
  disabled,
  note,
  canAll = false,
  draftId,
  onTyping,
  onEditLast,
  onPoll,
}: {
  placeholder: string;
  accounts: Account[];
  me: string;
  replyTo: ChatMessage | null;
  onCancelReply: () => void;
  onSend: (body: string, mentions: string[]) => Promise<boolean>;
  disabled?: boolean;
  note?: string | null;
  canAll?: boolean;
  /** What isn't sent yet is kept under this id, so changing channel doesn't lose it. */
  draftId: string;
  onTyping?: (typing: boolean) => void;
  /** Up arrow in an empty box: edit your last message. */
  onEditLast?: () => void;
  /** Shown in a channel, not in a thread. */
  onPoll?: () => void;
}) {
  const [text, setText] = useState(() => readDraft(draftId).text);
  const [marks, setMarks] = useState(false);
  const [emoji, setEmoji] = useState(false);
  /** The highlighted suggestion, and the text for which the list was closed with Esc. */
  const [at, setAt] = useState(0);
  const [closed, setClosed] = useState<string | null>(null);
  useEffect(() => {
    if (!emoji) return;
    const away = (e: PointerEvent) => !(e.target as HTMLElement).closest?.("[data-emoji]") && setEmoji(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [emoji]);
  const [busy, setBusy] = useState(false);
  const [caret, setCaret] = useState(() => readDraft(draftId).text.length);
  const [picked, setPicked] = useState<{ id: string; name: string }[]>(() => readDraft(draftId).picked);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    try {
      if (text) sessionStorage.setItem(draftKeyOf(draftId), JSON.stringify({ text: fromBox(text), picked }));
      else sessionStorage.removeItem(draftKeyOf(draftId));
    } catch {}
  }, [text, picked, draftId]);
  function mark(m: string) {
    const el = box.current;
    if (!el) return;
    const next = wrapSelection(text, el.selectionStart, el.selectionEnd, m);
    if (fromBox(next.text).length > MAX_LENGTH) return;
    setText(next.text);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(next.from, next.to);
      setCaret(next.to);
    });
  }
  useEffect(() => {
    if (replyTo) box.current?.focus();
  }, [replyTo]);
  const typing = typingMention(text, caret);
  const options = typing
    ? accounts
        .filter((a) => a.id !== me && a.name.toLowerCase().startsWith(typing.query.toLowerCase()))
        .slice(0, 6)
    : [];
  // @all tells everyone who reads the channel; only the developer and moderators may use it.
  const offerAll = Boolean(typing && canAll && "all".startsWith(typing.query.toLowerCase()));
  /** Puts something in place of what is between `from` and the caret. */
  function put(from: number, what: string) {
    const next = text.slice(0, from) + what + text.slice(caret);
    if (fromBox(next).length > MAX_LENGTH) return;
    setText(next);
    const pos = from + what.length;
    setCaret(pos);
    box.current?.focus();
    requestAnimationFrame(() => {
      box.current?.setSelectionRange(pos, pos);
    });
  }
  function pick(a: Account) {
    if (!typing) return;
    const name = a.name.replace(/\s+/g, "");
    put(typing.start, `@${name} `);
    setPicked((p) => [...p.filter((x) => x.id !== a.id), { id: a.id, name }]);
  }
  const colon = typing ? null : typingEmoji(text, caret);
  const tips: { key: string; row: React.ReactNode; run: () => void }[] = [
    ...(offerAll
      ? [
          {
            key: "all",
            run: () => put(typing!.start, "@all "),
            row: (
              <>
                <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-co text-white">
                  <Icon name="users" size={15} />
                </span>
                <span className="font-semibold">all</span>
                <span className="truncate text-[13px] text-mute">tell everyone in this channel</span>
              </>
            ),
          },
        ]
      : []),
    ...options.map((a) => ({
      key: a.id,
      run: () => pick(a),
      row: (
        <>
          <Face name={a.name} pic={a.avatar} size={26} />
          <span className="truncate font-medium">{a.name}</span>
          {a.developer && <span className="text-[12px] font-semibold text-co">developer</span>}
        </>
      ),
    })),
    ...(colon
      ? [...findEmotes(colon.query, 4).map((x) => ({ e: `:${x.code}:`, name: x.name })), ...findEmoji(colon.query, 6)].slice(0, 7).map((x) => ({
          key: x.e,
          run: () => put(colon.start, `${toBox(x.e)} `),
          row: (
            <>
              <span className="grid w-[32px] place-items-center text-[21px] leading-none">
                <AnyEmoji e={x.e} size={32} />
              </span>
              <span className="truncate font-medium">{x.name}</span>
            </>
          ),
        }))
      : []),
  ];
  const open = tips.length > 0 && closed !== text;
  const on = Math.min(at, tips.length - 1);
  async function send() {
    const body = fromBox(text).trim();
    if (!body || busy || disabled) return;
    setBusy(true);
    const ok = await onSend(body, mentionedIds(body, picked));
    setBusy(false);
    if (ok) {
      setText("");
      setCaret(0);
      setPicked([]);
      onTyping?.(false);
    }
  }
  return (
    <div className="relative">
      {emoji && (
        <div data-emoji role="dialog" aria-label="Emoji picker" className="absolute bottom-full right-0 z-10 mb-2 w-full max-w-[360px] rounded-xl bg-paper p-3 shadow-[0_4px_24px_rgb(var(--ink)/0.18)]">
          <EmojiPicker
            onPick={(e) => {
              setEmoji(false);
              const next = putEmoji(text, caret, caret, e);
              put(caret, next.text.slice(caret, next.caret));
            }}
          />
        </div>
      )}
      {open && !emoji && (
        <ul role="listbox" aria-label={colon ? "Emoji" : "Members"} className="absolute bottom-full left-0 right-0 z-10 mb-2 overflow-hidden rounded-xl bg-paper p-1 shadow-[0_4px_20px_rgb(var(--ink)/0.14)]">
          {tips.map((t, i) => (
            <li
              key={t.key}
              role="option"
              aria-selected={i === on}
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => setAt(i)}
              onClick={t.run}
              className={`tap flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg px-2 text-[15px] ${i === on ? "bg-soft" : ""}`}
            >
              {t.row}
            </li>
          ))}
        </ul>
      )}
      {replyTo && (
        <div className="mb-1.5 flex items-center gap-2 rounded-lg bg-soft px-3 py-1.5 text-[13.5px] text-mute">
          <Icon name="reply" size={14} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">
            Replying to <span className="font-semibold text-ink">{replyTo.author_name}</span>: <EmoteText text={previewText(replyTo.body)} line />
          </span>
          <button type="button" onClick={onCancelReply} aria-label="Stop replying" className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-line">
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
      {note ? (
        <p className="flex min-h-[46px] w-full items-center gap-2.5 border border-line bg-transparent px-4 text-[14px] text-mute">
          <Icon name="lock" size={16} className="shrink-0" />
          {note}
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="rounded-xl bg-soft py-1.5 pl-1.5 pr-1.5 ring-co/40 focus-within:ring-2"
        >
          {marks && (
            <div role="toolbar" aria-label="More for your message" className="flex flex-wrap items-center gap-0.5 pb-1">
              {onPoll && (
                <button type="button" onClick={onPoll} className="tap mr-1 inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[14.5px] font-semibold text-co hover:bg-ink/[0.06]">
                  <Icon name="poll" size={17} />
                  Poll
                </button>
              )}
              {MARKS.map((x) => (
                <button
                  key={x.mark}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => mark(x.mark)}
                  aria-label={x.label}
                  title={x.label}
                  className={`tap grid h-10 min-w-[40px] place-items-center rounded-lg px-2 text-[15px] hover:bg-ink/[0.06] ${x.look}`}
                >
                  {x.sample || <Icon name="eyeOff" size={17} />}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-1.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setMarks((v) => !v)}
            aria-expanded={marks}
            aria-label="Poll and text style"
            title="Poll and text style"
            className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-ink/[0.06] ${marks ? "text-co" : "text-mute"}`}
          >
            <Icon name="plus" size={20} className={`transition-transform motion-reduce:transition-none ${marks ? "rotate-45" : ""}`} />
          </button>
          <EmoteBox
            ref={box}
            value={text}
            onText={(next, pos) => {
              setText(next);
              setCaret(pos);
              setAt(0);
              setClosed(null);
              onTyping?.(Boolean(next.trim()));
            }}
            onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
            onKeyDown={(e) => {
              if (open && !e.nativeEvent.isComposing) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setAt((on + (e.key === "ArrowDown" ? 1 : -1) + tips.length) % tips.length);
                  return;
                }
                if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) {
                  e.preventDefault();
                  tips[on].run();
                  return;
                }
                if (e.key === "Escape") return setClosed(text);
              }
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
              if (e.key === "Escape") {
                if (emoji) setEmoji(false);
                else if (replyTo) onCancelReply();
              }
              if (e.key === "ArrowUp" && !text && onEditLast) {
                e.preventDefault();
                onEditLast();
              }
              if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "b" || e.key === "i")) {
                e.preventDefault();
                mark(e.key === "b" ? "**" : "*");
              }
            }}
            rows={1}
            max={MAX_LENGTH}
            grow={200}
            wrap="min-w-0 flex-1"
            placeholder={placeholder}
            aria-label={placeholder}
            autoComplete="off"
            className="min-h-[40px] bg-transparent py-1.5 text-[16px] outline-none placeholder:text-mute"
          />
          <button
            type="button"
            data-emoji
            onClick={() => setEmoji((v) => !v)}
            aria-expanded={emoji}
            aria-label="Emoji"
            title="Emoji"
            className={`tap grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-ink/[0.06] ${emoji ? "text-co" : "text-mute"}`}
          >
            <Icon name="smile" size={21} />
          </button>
          <button type="submit" disabled={!text.trim() || busy || disabled} aria-label="Send" className="press tap grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-co text-white disabled:opacity-40">
            <Icon name="send" size={18} />
          </button>
          </div>
        </form>
      )}
    </div>
  );
}

/** How many messages a channel opens with, how many more each step brings, and where it stops. */
const PAGE = 150;
const MOST = 600;

export const REASONS = ["Rude or hurtful", "Bullying", "Not safe for kids", "Spam", "Something else"];

export type ChatFocus = { id: number; thread: number | null } | null;

export function ChatRoom({
  channel,
  name,
  topic,
  me,
  can,
  roles,
  given,
  welcome,
  readOnly = null,
  slow = 0,
  onProfile,
  focus,
  onFocused,
  panelTab = "members",
  panelEl = null,
  onPanelPick,
  onPinCount,
  onGo,
  showTyping = true,
  narrow = false,
}: {
  /** Opens a message, in this channel or another. */
  onGo: (channel: ChatChannel, id: number, thread: number | null) => void;
  /** Off in channels only a role can read. */
  showTyping?: boolean;
  /** Beside the video: a thread opens over the chat, not next to it. */
  narrow?: boolean;
  /** Which part of the side panel is open; Search and Pinned are drawn there by this room. */
  panelTab?: "members" | "search" | "pinned";
  panelEl?: HTMLElement | null;
  /** A result or a pin was picked in the side panel (the phone's panel closes). */
  onPanelPick?: () => void;
  onPinCount?: (n: number) => void;
  channel: ChatChannel;
  name: string;
  topic: string;
  me: string;
  can: { moderate: boolean; pin: boolean };
  roles: Role[];
  given: MemberRole[];
  welcome: string;
  readOnly?: string | null;
  /** Slow mode in seconds; 0 is off, or this member doesn’t have to wait. */
  slow?: number;
  onProfile: (id: string) => void;
  focus: ChatFocus;
  onFocused: () => void;
}) {
  const accounts = useAccounts();
  const devIds = useMemo(() => new Set(accounts.filter((a) => a.developer).map((a) => a.id)), [accounts]);
  const [msgs, setMsgs] = useState<ChatMessage[] | null>(null);
  const [thread, setThread] = useState<ChatMessage | null>(null);
  const [threadMsgs, setThreadMsgs] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [threadCount, setThreadCount] = useState<Map<number, number>>(new Map());
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [showBlocked, setShowBlocked] = useState<Set<number>>(new Set());
  const [mutedUntil, setMutedUntil] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // What JUSTO says when it stops a message; only the writer sees it. `root` is the open thread, or null.
  const [bot, setBot] = useState<{ text: string; root: number | null } | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [threadReplyTo, setThreadReplyTo] = useState<ChatMessage | null>(null);
  const [menuFor, setMenuFor] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<{ id: number; body: string } | null>(null);
  const [removing, setRemoving] = useState<ChatMessage | null>(null);
  const [corrected, setCorrected] = useState<Set<number>>(new Set());
  const [votes, setVotes] = useState<PollVote[]>([]);
  const [polling, setPolling] = useState(false);
  /** Every emoji, for a reaction to this message. */
  const [emojiFor, setEmojiFor] = useState<ChatMessage | null>(null);
  const [reactorsOf, setReactorsOf] = useState<ChatMessage | null>(null);
  const [correcting, setCorrecting] = useState<ChatMessage | null>(null);
  const [picking, setPicking] = useState<ChatMessage | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [reporting, setReporting] = useState<ChatMessage | null>(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [pins, setPins] = useState<ChatMessage[]>([]);
  const searchOpen = panelTab === "search";
  useEffect(() => onPinCount?.(pins.length), [pins.length, onPinCount]);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<ChatMessage[] | null>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const threadEnd = useRef<HTMLDivElement>(null);
  // Everything after this time is new: it was written since the last visit, or while this tab was away.
  const [newFrom, setNewFrom] = useState<string | null>(() => chatSeenAt(me, channel));
  /** Marked unread by hand: reading on doesn't mark it read until you come back. */
  const keepUnread = useRef(false);
  const limit = useRef(PAGE);
  const [older, setOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  /** The scroll height before older messages came in, to stay on the same message. */
  const keepFrom = useRef<number | null>(null);
  const opened = useRef(false);
  const atEnd = useRef(true);
  /** The newest message seen at the bottom; set while scrolled up, for the "jump" button. */
  const [away, setAway] = useState<string | null>(null);
  const { typing, tell } = useTyping(channel, me, showTyping);
  const threadRef = useRef<ChatMessage | null>(null);
  threadRef.current = thread;

  /** Every known reply in a thread: which thread, and if it corrects the message. The counts come from here. */
  const replies = useRef(new Map<number, { root: number; fix: boolean }>());
  const tally = useCallback(() => {
    const counts = new Map<number, number>();
    const fixes = new Set<number>();
    for (const r of replies.current.values()) {
      counts.set(r.root, (counts.get(r.root) ?? 0) + 1);
      if (r.fix) fixes.add(r.root);
    }
    setThreadCount(counts);
    setCorrected(fixes);
  }, []);

  /** The number of the newest read, and the live changes that came in while it was on its way. */
  const asked = useRef(0);
  const meanwhile = useRef<(() => void)[] | null>(null);
  /** A live change shows at once. A read that started before it must not take it back, so it is done again after that. */
  const change = useCallback((f: () => void) => {
    f();
    meanwhile.current?.push(f);
  }, []);

  const put = useCallback(
    (m: ChatMessage) => {
      if (m.channel !== channel) return;
      if (m.thread_root !== null) {
        replies.current.set(m.id, { root: m.thread_root, fix: Boolean(readCorrection(m.embed)) });
        tally();
        if (threadRef.current?.id === m.thread_root) setThreadMsgs((l) => putMessage(l, m));
      } else {
        setMsgs((l) => l && putMessage(l, m));
        setThread((t) => (t?.id === m.id ? m : t));
      }
      setPins((l) => {
        const rest = dropMessage(l, m.id);
        return m.pinned ? [...rest, m].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)) : rest;
      });
    },
    [channel, tally],
  );
  const drop = useCallback(
    (id: number) => {
      setMsgs((l) => l && dropMessage(l, id));
      setThreadMsgs((l) => dropMessage(l, id));
      setPins((l) => dropMessage(l, id));
      if (replies.current.delete(id)) tally();
    },
    [tally],
  );

  const load = useCallback(async () => {
    const sb = client();
    if (!sb) return setMsgs([]);
    const n = ++asked.current;
    meanwhile.current = [];
    const { data, error } = await sb
      .from("chat_messages")
      .select(MESSAGE_COLUMNS)
      .eq("channel", channel)
      .is("thread_root", null)
      .order("created_at", { ascending: false })
      .limit(limit.current);
    if (n !== asked.current) return;
    if (error) {
      meanwhile.current = null;
      keepFrom.current = null;
      setProblem("Messages can’t be loaded right now.");
      return setMsgs((m) => m ?? []);
    }
    const roots = ((data as ChatMessage[]) ?? []).reverse();
    const ids = roots.map((m) => m.id);
    const t = threadRef.current;
    const [{ data: inThreads }, { data: tm }, { data: pinned }, { data: bl }, { data: to }] = await Promise.all([
      ids.length ? sb.from("chat_messages").select("id,thread_root,embed").in("thread_root", ids) : Promise.resolve({ data: [] as Reply[] }),
      t ? sb.from("chat_messages").select(MESSAGE_COLUMNS).eq("thread_root", t.id).order("created_at", { ascending: true }).limit(300) : Promise.resolve({ data: [] as ChatMessage[] }),
      sb.from("chat_messages").select(MESSAGE_COLUMNS).eq("channel", channel).eq("pinned", true).order("created_at", { ascending: false }).limit(50),
      sb.from("chat_blocks").select("blocked_id"),
      sb.from("chat_timeouts").select("until").eq("user_id", me).maybeSingle(),
    ]);
    const threadList = (tm as ChatMessage[] | null) ?? [];
    const allIds = [...ids, ...threadList.map((m) => m.id), ...(t ? [t.id] : [])];
    const pollIds = [...roots, ...(t ? [t] : [])].filter((m) => readPoll(m.embed)).map((m) => m.id);
    const [{ data: rx }, { data: vx }] = await Promise.all([
      allIds.length ? sb.from("chat_reactions").select("message_id,user_id,emoji").in("message_id", allIds) : Promise.resolve({ data: [] as Reaction[] }),
      pollIds.length ? sb.from("chat_poll_votes").select("message_id,user_id,choice").in("message_id", pollIds) : Promise.resolve({ data: [] as PollVote[] }),
    ]);
    // A newer read is on its way: that one counts.
    if (n !== asked.current) return;
    setProblem(null);
    setMsgs(roots);
    setOlder(roots.length >= limit.current && limit.current < MOST);
    replies.current = new Map(((inThreads as Reply[] | null) ?? []).map((r) => [r.id, { root: r.thread_root, fix: Boolean(readCorrection(r.embed)) }]));
    tally();
    if (threadRef.current?.id === t?.id) setThreadMsgs(threadList);
    readUpTo([...roots, ...((inThreads as Reply[] | null) ?? [])].map((m) => m.id));
    setPins((pinned as ChatMessage[] | null) ?? []);
    setReactions((rx as Reaction[] | null) ?? []);
    setVotes((vx as PollVote[] | null) ?? []);
    setBlocked(new Set(((bl as { blocked_id: string }[] | null) ?? []).map((b) => b.blocked_id)));
    const until = (to as { until: string } | null)?.until ?? null;
    setMutedUntil(until && Date.parse(until) > Date.now() ? until : null);
    if (t) {
      const fresh = roots.find((m) => m.id === t.id);
      if (fresh) setThread((now) => (now?.id === t.id ? fresh : now));
    }
    const late = meanwhile.current ?? [];
    meanwhile.current = null;
    late.forEach((f) => f());
  }, [channel, me, tally]);

  /** One message you just wrote or changed: it shows without waiting for the live line. */
  const pull = useCallback(
    async (id: unknown) => {
      const { data } = (typeof id === "number" && (await client()?.from("chat_messages").select(MESSAGE_COLUMNS).eq("id", id).maybeSingle())) || { data: null };
      if (!data) return load();
      change(() => put(data as ChatMessage));
    },
    [change, put, load],
  );

  /** The replies of the thread that opens, and the reactions to them. */
  const loadThread = useCallback(async (root: number) => {
    const sb = client();
    if (!sb) return;
    const { data, error } = await sb.from("chat_messages").select(MESSAGE_COLUMNS).eq("thread_root", root).order("created_at", { ascending: true }).limit(300);
    if (threadRef.current?.id !== root) return;
    if (error) return setProblem("Messages can’t be loaded right now.");
    const list = (data as ChatMessage[] | null) ?? [];
    setThreadMsgs((now) => now.filter((m) => m.thread_root === root).reduce(putMessage, list));
    if (!list.length) return;
    const ids = list.map((m) => m.id);
    const { data: rx } = await sb.from("chat_reactions").select("message_id,user_id,emoji").in("message_id", ids);
    if (rx) setReactions((rs) => [...rs.filter((r) => !ids.includes(r.message_id)), ...(rx as Reaction[])]);
  }, []);

  // Live: a change brings its own row, so nothing is read again. Only after a gap everything is.
  useEffect(() => {
    setMsgs(null);
    setThread(null);
    setReplyTo(null);
    replies.current = new Map();
    void load();
    const sb = client();
    if (!sb) return;
    let t = 0;
    const soon = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => void load(), 250);
    };
    const quit = listenToChat((e) => {
      if (e.kind === "again") return soon();
      if (e.kind === "gone") return change(() => drop(e.id));
      // The list got longer: reading it again must not lose the oldest message.
      if (e.isNew && e.message.channel === channel && e.message.thread_root === null) limit.current = Math.min(limit.current + 1, MOST);
      change(() => put(e.message));
    });
    let joined = false;
    const live = sb
      .channel(`chat-${channel}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_reactions" }, (p) => {
        const r = (p.eventType === "DELETE" ? p.old : p.new) as Reaction;
        change(() => setReactions((l) => withReaction(l, r, p.eventType !== "DELETE")));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_poll_votes" }, (p) => {
        const v = (p.eventType === "DELETE" ? p.old : p.new) as PollVote;
        const same = (x: PollVote) => x.message_id === v.message_id && x.user_id === v.user_id && x.choice === v.choice;
        change(() => setVotes((l) => (p.eventType === "DELETE" ? l.filter((x) => !same(x)) : l.some(same) ? l : [...l, { message_id: v.message_id, user_id: v.user_id, choice: v.choice }])));
      })
      // A mute, or its end, shows at once.
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_timeouts", filter: `user_id=eq.${me}` }, (p) => {
        const until = (p.new as { until?: string }).until;
        change(() => setMutedUntil(until && Date.parse(until) > Date.now() ? until : null));
      })
      .subscribe((s) => {
        if (s !== "SUBSCRIBED") return;
        if (joined) soon();
        joined = true;
      });
    const stopReturn = onReturn(soon);
    const reads = asked;
    return () => {
      // An answer still on its way is for the old channel.
      reads.current++;
      meanwhile.current = null;
      window.clearTimeout(t);
      stopReturn();
      quit();
      void sb.removeChannel(live);
    };
  }, [channel, me, load, change, put, drop]);

  useEffect(() => {
    setThreadMsgs([]);
    if (thread) void loadThread(thread.id);
    // Only when another thread is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread?.id]);

  /** Why the server said no. A muted member also reads until when. */
  function sayNo(message: string | undefined): string {
    if (!message?.includes("muted")) return chatError(message);
    if (mutedUntil) return mutedText(mutedUntil);
    // This page didn't know about the mute yet.
    void load();
    return chatError(message);
  }
  useEffect(() => {
    if (!mutedUntil) setProblem((p) => (p?.startsWith("You are muted") ? null : p));
  }, [mutedUntil]);

  // The box opens again by itself when a mute is over.
  useEffect(() => {
    if (!mutedUntil) return;
    // A longer wait than a day is looked at again after a day.
    const t = window.setTimeout(() => setMutedUntil((u) => (u && Date.parse(u) <= Date.now() ? null : u && `${u}`)), Math.min(Math.max(0, Date.parse(mutedUntil) - Date.now()) + 300, 86_400_000));
    return () => window.clearTimeout(t);
  }, [mutedUntil]);

  const lastAt = msgs?.at(-1)?.created_at;
  const firstNewId = useMemo(() => (newFrom ? msgs?.find((m) => m.created_at > newFrom && by(m) !== me && !blocked.has(by(m)))?.id : undefined), [msgs, newFrom, me, blocked]);

  const toEnd = useCallback(() => {
    atEnd.current = true;
    setAway(null);
    end.current?.scrollIntoView({ block: "end" });
  }, []);

  // Open at the first new message, or at the newest. After that, follow new messages only from the bottom.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !msgs) return;
    if (keepFrom.current !== null) {
      el.scrollTop += el.scrollHeight - keepFrom.current;
      keepFrom.current = null;
      return;
    }
    const first = !opened.current;
    opened.current = true;
    if (first && firstNewId) document.getElementById(`chat-${firstNewId}`)?.scrollIntoView({ block: "center" });
    else if (first || atEnd.current) toEnd();
    // Only when messages change; the first new one is read as it is at that time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, toEnd]);

  // The box grows or a phone's keyboard opens: the newest message stays above it.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const watch = new ResizeObserver(() => {
      if (opened.current && atEnd.current) el.scrollTop = el.scrollHeight;
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  function onScroll() {
    const el = scroller.current;
    if (!el || !opened.current) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (near === atEnd.current) return;
    atEnd.current = near;
    setAway(near ? null : lastAt ?? "");
  }
  const missed = away === null ? 0 : (msgs ?? []).filter((m) => m.created_at > away && by(m) !== me && !blocked.has(by(m))).length;

  // An open channel on a visible page is read. When the page goes away, what comes next is new.
  useEffect(() => {
    if (!lastAt) return;
    const seen = () => {
      if (keepUnread.current) return;
      if (document.visibilityState === "visible") markChatSeen(me, channel, lastAt);
      else setNewFrom(lastAt);
    };
    if (document.visibilityState === "visible") seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [lastAt, me, channel]);

  const loadOlder = useCallback(async () => {
    limit.current = Math.min(limit.current + PAGE, MOST);
    setLoadingOlder(true);
    keepFrom.current = scroller.current?.scrollHeight ?? null;
    await load();
    setLoadingOlder(false);
  }, [load]);

  // An open thread shows its newest reply.
  useEffect(() => {
    if (threadMsgs.length) threadEnd.current?.scrollIntoView({ block: "end" });
  }, [threadMsgs.length, thread?.id]);

  // Coming from a notification, a pin or a search result.
  useEffect(() => {
    if (!focus || !msgs) return;
    const id = focus.thread ?? focus.id;
    const target = msgs.find((m) => m.id === id);
    if (!target) {
      if (older) {
        if (!loadingOlder) void loadOlder();
        return;
      }
      setToast("That message is too old to open here, or it was deleted.");
      return onFocused();
    }
    if (focus.thread) setThread(target);
    requestAnimationFrame(() => document.getElementById(`chat-${id}`)?.scrollIntoView({ block: "center" }));
    setHighlight(focus.id);
    onFocused();
  }, [focus, msgs, older, loadingOlder, loadOlder, onFocused]);

  useEffect(() => {
    if (highlight === null) return;
    const t = window.setTimeout(() => setHighlight(null), 2500);
    return () => window.clearTimeout(t);
  }, [highlight]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const byId = useMemo(() => new Map([...(thread ? [thread] : []), ...(msgs ?? []), ...threadMsgs].map((m) => [m.id, m])), [msgs, threadMsgs, thread]);
  const counted = useMemo(() => countReactions(reactions, me), [reactions, me]);

  async function post(body: string, mentions: string[], reply: ChatMessage | null, root: ChatMessage | null) {
    const sb = client();
    if (!sb) return false;
    if (hasAll(body) && !can.moderate) {
      setProblem(chatError("all not allowed"));
      return false;
    }
    const { data, error } = await sb.rpc("chat_say", { p_kind: "post", p: { channel, body, reply_to: reply?.id ?? null, thread_root: root?.id ?? null, mentions } });
    const stopped = readBlocked(data);
    if (stopped) {
      setBot({ text: botNote(stopped), root: root?.id ?? null });
      if (stopped.until) void load();
      return false;
    }
    setBot(null);
    if (error) {
      setProblem(sayNo(error.message));
      if (error.message.includes("muted")) void load();
      return false;
    }
    setProblem(null);
    // Your own message brings you back to the bottom.
    if (!root) {
      keepUnread.current = false;
      setNewFrom(null);
      toEnd();
    }
    void pull((data as { id?: unknown } | null)?.id);
    return true;
  }

  async function react(m: ChatMessage, emoji: string) {
    setMenuFor(null);
    setEmojiFor(null);
    const sb = client();
    if (!sb) return;
    const mine = { message_id: m.id, user_id: me, emoji };
    // Show it at once; the answer says if it is on or off now.
    setReactions((rs) => withReaction(rs, mine, !rs.some((r) => r.message_id === m.id && r.user_id === me && r.emoji === emoji)));
    const { data, error } = await sb.rpc("chat_react", { p_id: m.id, p_emoji: emoji });
    if (error) {
      await load();
      return setProblem(sayNo(error.message));
    }
    change(() => setReactions((rs) => withReaction(rs, mine, data === true)));
  }

  function editLast(list: ChatMessage[]) {
    const m = [...list].reverse().find((x) => by(x) === me && !x.embed);
    if (!m) return;
    setEditing({ id: m.id, body: m.body });
    requestAnimationFrame(() => document.getElementById(`chat-${m.id}`)?.scrollIntoView({ block: "nearest" }));
  }

  async function correct(m: ChatMessage, body: string, note: string): Promise<string | null> {
    const { data, error } = (await client()?.rpc("chat_say", { p_kind: "correct", p: { id: m.id, body, note } })) ?? { data: null, error: { message: "" } };
    if (error) return sayNo(error.message);
    const stopped = readBlocked(data);
    if (stopped) {
      if (stopped.until) void load();
      return botNote(stopped);
    }
    setCorrecting(null);
    setToast(`Sent. ${m.author_name} will see it in the thread.`);
    void pull((data as { id?: unknown } | null)?.id);
    return null;
  }

  async function vote(m: ChatMessage, choice: number) {
    const sb = client();
    const poll = readPoll(m.embed);
    if (!sb || !poll) return;
    // Show it at once; only a no from the server reads the poll again.
    setVotes((vs) => {
      const mine = (v: PollVote) => v.message_id === m.id && v.user_id === me;
      const had = vs.some((v) => mine(v) && v.choice === choice);
      const rest = vs.filter((v) => !(mine(v) && (!poll.multi || v.choice === choice)));
      return had ? rest : [...rest, { message_id: m.id, user_id: me, choice }];
    });
    const { error } = await sb.rpc("chat_vote", { p_id: m.id, p_choice: choice });
    if (!error) return;
    await load();
    setProblem(sayNo(error.message));
  }

  async function copy(m: ChatMessage, link = false) {
    setMenuFor(null);
    try {
      await navigator.clipboard.writeText(link ? `${window.location.origin}/announcements?c=${m.channel}&m=${m.id}${m.thread_root ? `&t=${m.thread_root}` : ""}` : m.body);
      setToast(link ? "Link copied. It opens this message for members." : "Copied.");
    } catch {
      setToast("Your browser didn’t allow copying.");
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const { data, error } = (await client()?.rpc("chat_say", { p_kind: "edit", p: { id: editing.id, body: editing.body } })) ?? { data: null, error: null };
    if (error) return setProblem(sayNo(error.message));
    const stopped = readBlocked(data);
    if (stopped) {
      setBot({ text: botNote(stopped), root: thread && byId.get(editing.id)?.thread_root === thread.id ? thread.id : null });
      if (stopped.until) void load();
      return;
    }
    setBot(null);
    setEditing(null);
    void pull(editing.id);
  }

  async function remove(m: ChatMessage) {
    const { error } = (await client()?.rpc("chat_delete", { p_id: m.id })) ?? { error: null };
    setRemoving(null);
    if (error) return setProblem(sayNo(error.message));
    if (thread?.id === m.id) setThread(null);
    change(() => drop(m.id));
  }

  async function act(fn: string, args: Record<string, unknown>, done: string) {
    setMenuFor(null);
    const { error } = (await client()?.rpc(fn, args)) ?? { error: null };
    if (error) return setProblem(error.message.includes("developer") ? "The developer account can’t be muted." : sayNo(error.message));
    setToast(done);
    // Muting or reporting someone changes nothing on this page.
    if (fn === "chat_report" || fn === "chat_timeout") return;
    if (typeof args.p_id === "number") void pull(args.p_id);
    else void load();
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (term.length < 2) return setFound([]);
    const safe = term.replace(/[%_\\,()]/g, " ");
    const { data } = (await client()
      ?.from("chat_messages")
      .select(MESSAGE_COLUMNS)
      .ilike("body", `%${safe}%`)
      .order("created_at", { ascending: false })
      .limit(30)) ?? { data: [] };
    setFound(((data as ChatMessage[] | null) ?? []).filter((m) => !blocked.has(by(m))));
  }

  const people = q.trim().length >= 1 && searchOpen ? accounts.filter((a) => a.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];

  const myTag = useMemo(() => {
    const n = accounts.find((x) => x.id === me)?.name;
    return n ? new RegExp(`(^|[^\\p{L}\\p{N}_])@${n.replace(/\s+/g, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}_])`, "iu") : null;
  }, [accounts, me]);
  const forMe = useCallback(
    (m: ChatMessage) => {
      if (by(m) === me) return null;
      if (myTag?.test(m.body)) return "mention";
      if (m.reply_to && byId.get(m.reply_to)?.author_id === me) return "reply";
      // Only a new message in the channel tells everyone, not an answer with @all in it.
      if (!m.reply_to && !m.thread_root && hasAll(m.body) && (devIds.has(by(m)) || topRole(by(m), roles, given)?.can_moderate)) return "all";
      return null;
    },
    [me, byId, devIds, roles, given, myTag],
  );
  const picById = useMemo(() => new Map(accounts.map((x) => [x.id, x.avatar])), [accounts]);
  const typingIn = (root: number | null) =>
    typing
      .filter((t) => t.thread === root && !blocked.has(t.user))
      .map((t) => accounts.find((x) => x.id === t.user)?.name)
      .filter((n): n is string => Boolean(n));
  const nameOf = (id: string) => accounts.find((x) => x.id === id)?.name ?? "Someone";
  const votesBy = useMemo(() => {
    const out = new Map<number, PollVote[]>();
    for (const v of votes) out.set(v.message_id, [...(out.get(v.message_id) ?? []), v]);
    return out;
  }, [votes]);
  const whoReacted = (id: number, emoji: string) =>
    reactions
      .filter((r) => r.message_id === id && r.emoji === emoji)
      .map((r) => (r.user_id === me ? "You" : nameOf(r.user_id)))
      .join(", ");
  const actions: Actions = {
    nameOf,
    votes: votesBy,
    vote: (m, c) => void vote(m, c),
    endPoll: (m) => void act("chat_poll_end", { p_id: m.id }, "The poll is over."),
    canModerate: can.moderate,
    whoReacted,
    picOf: (m) => picById.get(by(m)) ?? m.author_avatar,
    forMe,
    me,
    roleOf: (id) => topRole(id, roles, given),
    devIds,
    blocked,
    reactions: counted,
    threadCount,
    byId,
    react: (m, e) => void react(m, e),
    reply: (m) => (m.thread_root ? setThreadReplyTo(m) : setReplyTo(m)),
    openThread: (m) => {
      setThreadReplyTo(null);
      setThread(m);
    },
    menu: setMenuFor,
    profile: onProfile,
    showBlocked,
    reveal: (id) => setShowBlocked((s) => new Set(s).add(id)),
    editing,
    setEditing,
    saveEdit: () => void saveEdit(),
    highlight,
    word: setWord,
    thank: (m) => void act("chat_thank", { p_id: m.id }, `You thanked ${m.author_name}.`),
    corrected,
  };

  const muteNote = mutedUntil ? mutedText(mutedUntil) : readOnly;

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 md:px-6 md:pb-4">
          {older ? (
            <div className="flex justify-center py-4">
              <button type="button" onClick={() => void loadOlder()} disabled={loadingOlder} className="tap min-h-[40px] rounded-full bg-soft px-4 text-[14px] font-semibold text-co hover:bg-line disabled:opacity-60">
                {loadingOlder ? "Loading…" : "Show older messages"}
              </button>
            </div>
          ) : narrow ? (
            <p className="px-1.5 pb-1 pt-4 text-[14px] leading-snug text-mute">Talk about the video in English. Be kind, and don’t tell the ending.{" "}
              <Link href="/rules" className="font-semibold text-co underline underline-offset-2">
                Community rules
              </Link>
            </p>
          ) : (
          <div className="flex flex-col items-start gap-1 pb-2 pt-5 md:pt-6">
            <Friends scale={3} className="-ml-1" />
            <h2 className="headword mt-2 text-[23px] leading-tight md:text-[28px]">Welcome to #{name}</h2>
            <p className="max-w-[560px] text-[14px] text-mute md:text-[15px]">
              {channel === "english-practice"
                ? "Write in English and help each other. Mistakes are welcome: that’s how we learn. Start a thread under a sentence to talk about it."
                : channel === "general"
                  ? "Talk with other MIMO learners. Be kind, keep it safe and never share private things like your address or phone number."
                  : topic || "Be kind, keep it safe and never share private things like your address or phone number."}{" "}
              <Link href="/rules" className="font-semibold text-co underline underline-offset-2">
                Community rules
              </Link>
            </p>
            {welcome && (
              <p className="mt-2 max-w-[560px] whitespace-pre-wrap rounded-xl bg-hl/40 px-3.5 py-2.5 text-[14.5px] leading-relaxed">{welcome}</p>
            )}
            {channel === "general" && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1 text-[13px] font-semibold text-mute">
                <Icon name="refresh" size={14} /> Messages here are deleted after 24 hours.
              </p>
            )}
          </div>
          )}
          {problem && (
            <p role="status" className="mb-3 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
              {problem}
            </p>
          )}
          {msgs === null ? (
            <p className="py-6 text-[15px] text-mute">Loading…</p>
          ) : msgs.length === 0 ? (
            <p className="py-6 text-[16px] first-letter:uppercase text-mute">no messages yet. say hello!</p>
          ) : (
            <ol className="flex flex-col">
              {msgs.map((m, i) => (
                <Line key={m.id} m={m} prev={msgs[i - 1]} a={actions} firstNew={m.id === firstNewId} />
              ))}
            </ol>
          )}
          <div ref={end} />
        </div>
        {away !== null && msgs && msgs.length > 0 && (
          <button
            type="button"
            onClick={toEnd}
            className="press tap absolute bottom-2 left-1/2 inline-flex min-h-[40px] -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-co px-4 text-[14px] font-semibold text-white shadow-[0_4px_14px_rgb(var(--ink)/0.2)]"
          >
            {missed ? (missed === 1 ? "1 new message" : `${missed} new messages`) : "Jump to newest"}
            <Icon name="arrow" size={16} className="rotate-90" />
          </button>
        )}
        </div>
        <div className={muteNote && !replyTo ? "shrink-0 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-1 md:px-6 md:pb-5" : "shrink-0 bg-paper px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-1 md:px-6 md:pb-5"}>
          <TypingLine names={typingIn(null)} />
          {bot && bot.root === null && <BotNote text={bot.text} onClose={() => setBot(null)} />}
          <Composer
            draftId={`${me}.${channel}`}
            onTyping={(on) => tell(on, null)}
            onEditLast={() => editLast(msgs ?? [])}
            placeholder={narrow ? "Write a message" : `Message #${name}`}
            accounts={accounts}
            me={me}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            onSend={async (body, mentions) => {
              const ok = await post(body, mentions, replyTo, null);
              if (ok) setReplyTo(null);
              return ok;
            }}
            note={muteNote}
            canAll={can.moderate}
            onPoll={() => setPolling(true)}
          />
          {channel === "general" && !muteNote && <p className="mt-1.5 text-center text-[12px] text-mute">Messages in #general are deleted after 24 hours.</p>}
          {slow > 0 && !muteNote && <p className="mt-1.5 text-center text-[13px] text-mute">Slow mode: one message every {waitText(slow).replace(/^1 /, "")}.</p>}
        </div>
      </div>

      {thread && (
        <aside
          aria-label="Thread"
          className={`${narrow ? "absolute inset-0 z-20" : "fixed inset-0 z-[55] lg:static lg:z-auto lg:w-[380px] lg:shrink-0 lg:shadow-[-1px_0_0_rgb(var(--ink)/0.07)]"} flex flex-col bg-paper`}
        >
          <header className={`flex h-14 shrink-0 items-center gap-2 px-3 ${narrow ? "" : "pt-[env(safe-area-inset-top)]"} shadow-[0_1px_0_rgb(var(--ink)/0.06)] md:h-[64px] md:px-4 md:pt-0`}>
            <Icon name="thread" size={20} className="text-co" />
            <h2 className="flex-1 text-[16px] font-bold">Thread</h2>
            <button type="button" onClick={() => setThread(null)} aria-label="Close thread" className="tap grid h-11 w-11 place-items-center rounded-full hover:bg-soft">
              <Icon name="close" size={19} />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 md:px-3">
            <ol className="flex flex-col">
              <Line m={thread} prev={undefined} a={actions} inThread />
            </ol>
            <div className="my-3 flex items-center gap-3">
              <span className="text-[12.5px] font-semibold text-mute">{threadMsgs.length === 1 ? "1 reply" : `${threadMsgs.length} replies`}</span>
              <span className="h-px flex-1 bg-line" />
            </div>
            <ol className="flex flex-col">
              {threadMsgs.map((m, i) => (
                <Line key={m.id} m={m} prev={threadMsgs[i - 1] ?? thread} a={actions} inThread />
              ))}
            </ol>
            <div ref={threadEnd} />
          </div>
          <div className="shrink-0 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] md:pb-4">
            <TypingLine names={typingIn(thread.id)} />
            {bot?.root === thread.id && <BotNote text={bot.text} onClose={() => setBot(null)} />}
            <Composer
              key={thread.id}
              draftId={`${me}.${channel}.${thread.id}`}
              onTyping={(on) => tell(on, thread.id)}
              onEditLast={() => editLast(threadMsgs)}
              placeholder="Reply in the thread"
              accounts={accounts}
              me={me}
              replyTo={threadReplyTo}
              onCancelReply={() => setThreadReplyTo(null)}
              onSend={async (body, mentions) => {
                const ok = await post(body, mentions, threadReplyTo, thread);
                if (ok) setThreadReplyTo(null);
                return ok;
              }}
              note={muteNote}
              canAll={can.moderate}
            />
          </div>
        </aside>
      )}

      {menuFor && (
        <Modal onClose={() => setMenuFor(null)} label="Message options" place="center" width={380}>
          <div className="grid grid-cols-9 gap-1 pb-3">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => void react(menuFor, e)} aria-label={`React ${e}`} className="tap grid h-11 w-full place-items-center rounded-xl bg-soft text-[19px] hover:bg-line">
                {e}
              </button>
            ))}
            <button type="button" onClick={() => (setMenuFor(null), setEmojiFor(menuFor))} aria-label="More emoji" title="More emoji" className="tap grid h-11 w-full place-items-center rounded-xl bg-soft text-mute hover:bg-line hover:text-ink">
              <Icon name="plus" size={17} />
            </button>
          </div>
          <ul className="flex flex-col gap-0.5 text-[15.5px]">
            {[
              { icon: "reply" as const, label: "Reply", on: true, run: () => (setMenuFor(null), actions.reply(menuFor)) },
              { icon: "thread" as const, label: "Open thread", on: !menuFor.thread_root, run: () => (setMenuFor(null), actions.openThread(menuFor)) },
              { icon: "search" as const, label: "Look up a word", on: !readQuestion(menuFor.embed), run: () => (setMenuFor(null), setPicking(menuFor)) },
              { icon: "check" as const, label: "Suggest a correction", on: !muteNote && menuFor.author_id !== null && by(menuFor) !== me && !menuFor.embed && hasWords(menuFor.body), run: () => (setMenuFor(null), setCorrecting(menuFor)) },
              { icon: "smile" as const, label: "See reactions", on: Boolean(counted.get(menuFor.id)?.length), run: () => (setMenuFor(null), setReactorsOf(menuFor)) },
              { icon: "copy" as const, label: "Copy text", on: true, run: () => void copy(menuFor) },
              { icon: "link" as const, label: "Copy link", on: true, run: () => void copy(menuFor, true) },
              {
                icon: "eyeOff" as const,
                label: "Mark as unread",
                on: !menuFor.thread_root && by(menuFor) !== me,
                run: () => {
                  setMenuFor(null);
                  keepUnread.current = true;
                  setNewFrom(markChatUnread(me, channel, menuFor.created_at));
                  setToast("Marked as unread. You’ll see it when you open another channel.");
                },
              },
              { icon: "edit" as const, label: "Edit", on: by(menuFor) === me && !menuFor.embed, run: () => (setMenuFor(null), setEditing({ id: menuFor.id, body: menuFor.body })) },
              { icon: "pin" as const, label: menuFor.pinned ? "Unpin" : "Pin to the channel", on: can.pin && !menuFor.thread_root, run: () => void act("chat_pin", { p_id: menuFor.id, p_on: !menuFor.pinned }, menuFor.pinned ? "Unpinned." : "Pinned.") },
              { icon: "flag" as const, label: "Report", on: menuFor.author_id !== null && by(menuFor) !== me, run: () => (setMenuFor(null), setReason(REASONS[0]), setReporting(menuFor)) },
              {
                icon: "block" as const,
                label: blocked.has(by(menuFor)) ? `Unblock ${menuFor.author_name}` : `Block ${menuFor.author_name}`,
                on: menuFor.author_id !== null && by(menuFor) !== me && !devIds.has(by(menuFor)),
                run: () =>
                  void act(
                    "chat_block",
                    { p_user: by(menuFor), p_on: !blocked.has(by(menuFor)) },
                    blocked.has(by(menuFor)) ? `${menuFor.author_name} is unblocked.` : `You won’t see ${menuFor.author_name}’s messages. Unblock any time from the same menu.`,
                  ),
              },
              { icon: "lock" as const, label: "Mute for 1 hour", on: can.moderate && menuFor.author_id !== null && by(menuFor) !== me && !devIds.has(by(menuFor)), run: () => void act("chat_timeout", { p_user: by(menuFor), p_minutes: 60 }, `${menuFor.author_name} can’t write for 1 hour.`) },
              { icon: "lock" as const, label: "Mute for 1 day", on: can.moderate && menuFor.author_id !== null && by(menuFor) !== me && !devIds.has(by(menuFor)), run: () => void act("chat_timeout", { p_user: by(menuFor), p_minutes: 1440 }, `${menuFor.author_name} can’t write for 1 day.`) },
              { icon: "trash" as const, label: "Delete", on: by(menuFor) === me || can.moderate, run: () => (setMenuFor(null), setRemoving(menuFor)), danger: true },
            ]
              .filter((x) => x.on)
              .map((x) => (
                <li key={x.label}>
                  <button type="button" onClick={x.run} className={`tap flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-soft ${"danger" in x && x.danger ? "text-bad" : ""}`}>
                    <Icon name={x.icon} size={19} />
                    {x.label}
                  </button>
                </li>
              ))}
          </ul>
        </Modal>
      )}

      {picking && (
        <WordPicker
          text={withoutEmotes(picking.body)}
          onClose={() => setPicking(null)}
          onPick={(w) => {
            setPicking(null);
            setWord(w);
          }}
        />
      )}
      {polling && (
        <PollModal
          channel={name}
          maxHours={channel === "general" ? 8 : 168}
          onClose={() => setPolling(false)}
          onSend={async (p) => {
            const { data, error } = (await client()?.rpc("chat_say", { p_kind: "poll", p: { channel, question: p.question, options: p.options, multi: p.multi, hours: p.hours } })) ?? { data: null, error: { message: "" } };
            if (error) return sayNo(error.message);
            const stopped = readBlocked(data);
            if (stopped) {
              if (stopped.until) void load();
              return botNote(stopped);
            }
            setPolling(false);
            keepUnread.current = false;
            setNewFrom(null);
            toEnd();
            void pull((data as { id?: unknown } | null)?.id);
            return null;
          }}
        />
      )}
      {emojiFor && (
        <Modal onClose={() => setEmojiFor(null)} labelledBy="react-title" width={400}>
          <ModalHead id="react-title" title="Pick a reaction" onClose={() => setEmojiFor(null)} />
          <EmojiPicker onPick={(e) => void react(emojiFor, e)} />
        </Modal>
      )}
      {reactorsOf && (
        <Modal onClose={() => setReactorsOf(null)} labelledBy="reactors-title" width={400}>
          <ModalHead id="reactors-title" title="Reactions" onClose={() => setReactorsOf(null)} />
          <ul className="flex flex-col gap-2.5">
            {(counted.get(reactorsOf.id) ?? []).map((r) => (
              <li key={r.emoji} className="flex items-start gap-3 text-[15.5px]">
                <span className="text-[22px] leading-none">
                  <AnyEmoji e={r.emoji} size={32} quiet={false} />
                </span>
                <span className="min-w-0 flex-1 break-words">{whoReacted(reactorsOf.id, r.emoji)}</span>
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {word && <WordSheet key={word} word={word} onClose={() => setWord(null)} />}
      {correcting && <CorrectionModal m={correcting} onClose={() => setCorrecting(null)} onSend={(body, note) => correct(correcting, body, note)} />}

      {reporting && (
        <Modal onClose={() => setReporting(null)} label="Report this message" width={420}>
          <ModalHead id="report-title" title="Report this message" onClose={() => setReporting(null)} note="Only the developer sees reports. The writer isn’t told who reported it." />
          <p className="mb-3 line-clamp-3 rounded-xl bg-soft px-3 py-2 text-[14px]">
            <span className="font-semibold">{reporting.author_name}:</span> <EmoteText text={reporting.body} line />
          </p>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-[14px] font-semibold">What’s wrong?</legend>
            {REASONS.map((r) => (
              <label key={r} className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[15px] hover:bg-soft">
                <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-[rgb(var(--co))]" />
                {r}
              </label>
            ))}
          </fieldset>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setReporting(null)} className="tap min-h-[44px] rounded-xl px-4 font-semibold text-mute hover:bg-soft">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const m = reporting;
                setReporting(null);
                void act("chat_report", { p_id: m.id, p_reason: reason }, "Thanks. The developer will look at it.");
              }}
              className="press tap min-h-[44px] rounded-xl bg-co px-4 font-semibold text-white"
            >
              Send report
            </button>
          </div>
        </Modal>
      )}

      {panelEl &&
        panelTab === "search" &&
        createPortal(
          <div className="flex flex-col gap-2 pb-4">
            <form onSubmit={(e) => void search(e)} className="flex items-center gap-2 rounded-xl border-2 border-line bg-paper px-3 focus-within:border-co">
              <Icon name="search" size={17} className="text-mute" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search messages and people"
                aria-label="Search messages and people"
                className="min-h-[44px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute"
              />
            </form>
            {!q.trim() && !found && <p className="px-1 text-[13.5px] text-mute">Type a word and press Enter to search the messages. Names show as you type.</p>}
            {people.map((p) => (
              <button key={p.id} type="button" onClick={() => onProfile(p.id)} className="tap flex min-h-[44px] w-full items-center gap-2 rounded-xl px-2 text-left text-[15px] hover:bg-ink/[0.05]">
                <Face name={p.name} pic={p.avatar} size={28} />
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="text-[12.5px] text-mute">member</span>
              </button>
            ))}
            {found?.length === 0 && <p className="px-1 py-1 text-[14px] text-mute">No messages found.</p>}
            {found?.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onPanelPick?.();
                  onGo(m.channel, m.id, m.thread_root);
                }}
                className="tap flex w-full flex-col rounded-xl bg-paper px-3 py-2 text-left shadow-[0_1px_0_rgb(var(--ink)/0.06)] hover:bg-soft"
              >
                <span className="text-[12.5px] text-mute">
                  <span className="font-semibold text-ink">{m.author_name}</span> in #{m.channel} · {dayLabel(new Date(m.created_at))}
                </span>
                <span className="line-clamp-3 text-[14.5px]"><EmoteText text={previewText(m.body)} line /></span>
              </button>
            ))}
          </div>,
          panelEl,
        )}
      {panelEl &&
        panelTab === "pinned" &&
        createPortal(
          pins.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <PixelFriend who="snail" scale={4} />
              <p className="text-[15px] text-mute">Nothing is pinned in #{name} yet.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2 pb-4">
              {pins.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onPanelPick?.();
                      onGo(m.channel, m.id, null);
                    }}
                    className="tap w-full rounded-xl bg-paper px-3 py-2 text-left shadow-[0_1px_0_rgb(var(--ink)/0.06)] hover:bg-soft"
                  >
                    <span className="flex items-center gap-1 text-[12.5px] text-mute">
                      <Icon name="pin" size={12} />
                      <span className="font-semibold text-ink">{m.author_name}</span> · {dayLabel(new Date(m.created_at))}
                    </span>
                    <span className="mt-0.5 line-clamp-4 block text-[14.5px]"><EmoteText text={previewText(m.body)} line /></span>
                  </button>
                </li>
              ))}
            </ul>
          ),
          panelEl,
        )}

      {removing && (
        <ConfirmModal
          title="Delete this message?"
          text={removing.thread_root ? "It goes away for everyone." : "It goes away for everyone, with its thread."}
          confirm="Delete"
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      )}

      {toast && (
        <div role="status" className="pop fixed bottom-24 left-4 right-4 z-[70] mx-auto max-w-[420px] rounded-xl bg-ink px-4 py-3 text-[14.5px] text-paper shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

/** What a guest sees in a members' channel: no messages, a way in. */
export function ChatSignIn({ name, onSignIn }: { name: string; onSignIn: () => void }) {
  return (
    <div className="grid flex-1 place-items-center px-6 py-10">
      <div className="flex max-w-[380px] flex-col items-center gap-3 text-center">
        <Friends scale={4} act="hop" />
        <h2 className="headword text-[26px] leading-tight">#{name} is for members</h2>
        <p className="text-[15px] leading-relaxed text-mute">Sign in to read and write here. It keeps the chat friendly and safe for everyone.{" "}
              <Link href="/rules" className="font-semibold text-co underline underline-offset-2">
                Community rules
              </Link>
            </p>
        <button type="button" onClick={onSignIn} className="press tap mt-1 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-co px-5 font-semibold text-white">
          <Icon name="user" size={19} />
          Sign in to join
        </button>
      </div>
    </div>
  );
}

/** Mentions and replies, newest first. Opening the list marks them read. */
export function NotificationBell({
  me,
  onGo,
  onTicket,
  staff,
}: {
  me: string;
  onGo: (channel: ChatChannel, id: number, thread: number | null) => void;
  onTicket: (id: number) => void;
  /** Only the developer still sees ticket notes (in #tickets). */
  staff: boolean;
}) {
  const [list, setList] = useState<ChatNotification[]>([]);
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    const { data } = (await client()
      ?.from("chat_notifications")
      .select("id,kind,actor_name,created_at,read_at,message_id,ticket_id,conversation_id,chat_messages(body,channel,thread_root),support_tickets(subject)")
      .order("created_at", { ascending: false })
      .limit(30)) ?? { data: null };
    // Direct messages and support tickets were taken out: their notes don't show any more.
    if (Array.isArray(data))
      setList((data as unknown as ChatNotification[]).filter((n) => !n.conversation_id && !n.kind.startsWith("dm") && (staff || !n.ticket_id)));
  }, [staff]);
  useEffect(() => {
    void load();
    const sb = client();
    if (!sb) return;
    const live = sb
      .channel(`chat-notes-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_notifications", filter: `user_id=eq.${me}` }, () => void load())
      .subscribe();
    return () => void sb.removeChannel(live);
  }, [me, load]);
  // A channel the member muted shows no new marks, even for notes from before the mute.
  const muted = useMutedList();
  const unread = list.filter((n) => !n.read_at && !(n.chat_messages && muted.includes(n.chat_messages.channel))).length;
  // In quiet hours the bell shows no number; opening it still reads everything.
  const quiet = useQuiet().until !== null;
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          if (unread) void client()?.rpc("chat_read_notifications").then(() => void load());
        }}
        aria-label={unread && !quiet ? `Notifications, ${unread} new` : "Notifications"}
        title="Notifications"
        className="tap relative grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-soft"
      >
        <Icon name="bell" />
        {unread > 0 && !quiet && <span className="absolute right-1.5 top-1.5 min-w-[18px] rounded-full bg-co px-1 text-center text-[11px] font-bold leading-[18px] text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)} label="Notifications" place="corner" width={400}>
          <ModalHead id="notes-title" title="Notifications" onClose={() => setOpen(false)} />
          {list.length === 0 ? (
            <p className="text-[15px] text-mute">When someone names you with @, answers you, writes to you or writes in your ticket, it shows up here. So do corrections and thank-yous.</p>
          ) : (
            <ul className="flex max-h-[60vh] flex-col gap-1 overflow-y-auto">
              {list.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    disabled={!n.chat_messages && !n.ticket_id && !n.conversation_id}
                    onClick={() => {
                      setOpen(false);
                      if (n.ticket_id) return onTicket(n.ticket_id);
                      if (n.chat_messages && n.message_id) onGo(n.chat_messages.channel, n.message_id, n.chat_messages.thread_root);
                    }}
                    className={`tap w-full rounded-xl px-3 py-2 text-left hover:bg-soft ${n.read_at ? "" : "bg-co/[0.06]"}`}
                  >
                    <span className="text-[13px] text-mute">
                      <span className="font-semibold text-ink">{n.actor_name}</span> {n.kind === "ticket"
                        ? "wrote in a ticket"
                        : n.kind === "dm_request"
                          ? "wants to send you messages"
                          : n.kind === "dm_accepted"
                            ? "accepted your message request"
                            : n.kind === "dm"
                              ? "sent you a message"
                              : n.kind === "mention"
                                ? "named you"
                                : n.kind === "correction"
                                  ? "suggested a correction"
                                  : n.kind === "thanks"
                                    ? "thanked you for a correction"
                                : "replied to you"}
                      {n.chat_messages ? ` in #${n.chat_messages.channel}` : ""} · {dayLabel(new Date(n.created_at))} {timeLabel(new Date(n.created_at))}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[14.5px]">{n.kind === "ticket"
                        ? n.support_tickets?.subject ?? "A ticket"
                        : n.kind.startsWith("dm")
                          ? "Open direct messages"
                          : n.chat_messages ? <EmoteText text={previewText(n.chat_messages.body)} line /> : "This message was deleted."}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </>
  );
}
