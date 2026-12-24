"use client";

import { useEffect, useMemo, useState } from "react";
import { POLL_ANSWER, POLL_MAX, countVotes, pollOver, timeLeft, type Poll, type PollVote } from "@/lib/chat";
import { Icon } from "../ui/Icon";
import { emoteWords } from "@/lib/emoteNames";
import { EmoteText } from "./Emote";
import { Modal, ModalHead } from "../ui/Modal";

/** A poll in the chat. The bars show after you vote, or when it is over. */
export function PollCard({
  question,
  poll,
  votes,
  me,
  nameOf,
  canEnd,
  onVote,
  onEnd,
}: {
  question: string;
  poll: Poll;
  votes: PollVote[];
  me: string;
  nameOf: (id: string) => string;
  canEnd: boolean;
  onVote: (choice: number) => void;
  onEnd: () => void;
}) {
  const [, tick] = useState(0);
  const [peek, setPeek] = useState(false);
  const [who, setWho] = useState(false);
  const over = pollOver(poll);
  // Closes by itself while the page is open, and keeps "2 hours left" right.
  useEffect(() => {
    if (over) return;
    const t = window.setInterval(() => tick((n) => n + 1), 15_000);
    return () => window.clearInterval(t);
  }, [over]);
  const { counts, people, top } = useMemo(() => countVotes(votes, poll.options.length), [votes, poll.options.length]);
  const mine = votes.filter((v) => v.user_id === me).map((v) => v.choice);
  const show = over || peek || mine.length > 0;
  return (
    <div className="mt-1.5 max-w-[480px] rounded-xl bg-soft px-3.5 py-3">
      <p className="flex items-center gap-1.5 text-[14px] first-letter:uppercase leading-none text-co">
        <Icon name="poll" size={16} />
        {over ? "poll · it’s over" : "poll"}
      </p>
      <h3 className="headword mt-2 break-words text-[20px] leading-snug">
        <EmoteText text={question} line />
      </h3>
      {!over && <p className="mt-1 text-[13px] text-mute">{poll.multi ? "Pick one or more." : "Pick one."}</p>}
      <div className="mt-2.5 flex flex-col gap-1.5" role="group" aria-label="Answers">
        {poll.options.map((o, i) => {
          const on = mine.includes(i);
          const share = people ? Math.round((counts[i] / people) * 100) : 0;
          const win = over && top > 0 && counts[i] === top;
          return (
            <button
              key={i}
              type="button"
              disabled={over}
              aria-pressed={on}
              onClick={() => onVote(i)}
              className={`relative flex min-h-[46px] w-full items-center gap-2.5 overflow-hidden rounded-lg bg-paper px-3 py-2 text-left text-[15.5px] ring-inset ${on ? "ring-2 ring-co" : "ring-1 ring-line"} ${over ? "" : "tap hover:ring-co"}`}
            >
              {show && <span aria-hidden="true" className={`absolute inset-y-0 left-0 transition-[width] duration-500 motion-reduce:transition-none ${win ? "bg-hl/70" : on ? "bg-co/15" : "bg-ink/[0.06]"}`} style={{ width: `${share}%` }} />}
              <span className={`relative min-w-0 flex-1 break-words ${win ? "font-semibold" : ""}`}>{o}</span>
              {on && <Icon name="check" size={17} className="relative shrink-0 text-co" />}
              {show && (
                <span className="relative shrink-0 text-[14px] font-semibold tabular-nums">
                  {share}%<span className="sr-only">, {counts[i]} votes</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-mute">
        {people > 0 && show ? (
          <button type="button" onClick={() => setWho(true)} className="tap font-semibold text-co hover:underline">
            {people === 1 ? "1 person voted" : `${people} people voted`}
          </button>
        ) : (
          <span>{people === 0 ? "No votes yet" : people === 1 ? "1 person voted" : `${people} people voted`}</span>
        )}
        {!over && <span>{timeLeft(poll.closes_at)}</span>}
        {!show && people > 0 && (
          <button type="button" onClick={() => setPeek(true)} className="tap font-semibold text-co hover:underline">
            Show results
          </button>
        )}
        {!over && canEnd && (
          <button type="button" onClick={onEnd} className="tap font-semibold text-co hover:underline">
            End now
          </button>
        )}
      </p>
      {who && (
        <Modal onClose={() => setWho(false)} labelledBy="who-voted" width={420}>
          <ModalHead id="who-voted" title="Who voted" onClose={() => setWho(false)} note={emoteWords(question)} />
          <dl className="flex flex-col gap-3">
            {poll.options.map((o, i) => (
              <div key={i}>
                <dt className="flex gap-2 text-[15px] font-semibold">
                  <span className="min-w-0 flex-1 break-words">{o}</span>
                  <span className="tabular-nums text-mute">{counts[i]}</span>
                </dt>
                <dd className="text-[14.5px] text-mute">
                  {votes
                    .filter((v) => v.choice === i)
                    .map((v) => nameOf(v.user_id))
                    .join(", ") || "Nobody"}
                </dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
    </div>
  );
}

const TIMES = [
  { h: 1, label: "1 hour" },
  { h: 8, label: "8 hours" },
  { h: 24, label: "1 day" },
  { h: 72, label: "3 days" },
  { h: 168, label: "1 week" },
];

export type NewPoll = { question: string; options: string[]; multi: boolean; hours: number };

/** Make a poll: a question, two to six answers and how long it stays open. */
export function PollModal({ channel, maxHours, onSend, onClose }: { channel: string; maxHours: number; onSend: (p: NewPoll) => Promise<string | null>; onClose: () => void }) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multi, setMulti] = useState(false);
  const [hours, setHours] = useState(Math.min(24, maxHours));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const twice = new Set(filled.map((o) => o.toLowerCase())).size < filled.length;
  const ready = question.trim() !== "" && filled.length >= 2 && !twice;
  const field = "min-h-[46px] w-full min-w-0 rounded-xl border-2 border-line bg-paper px-3 text-[16px] outline-none placeholder:text-mute focus:border-co";
  return (
    <Modal onClose={onClose} labelledBy="poll-title" width={480}>
      <ModalHead id="poll-title" title="Make a poll" onClose={onClose} note={`It goes to #${channel}. Everyone can see who voted for what.`} />
      <form
        className="flex flex-col gap-3.5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ready || busy) return;
          setBusy(true);
          const problem = await onSend({ question: question.trim(), options: filled, multi, hours });
          setBusy(false);
          setErr(problem);
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-semibold">Question</span>
          <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={300} placeholder="Which film do you like best?" className={field} />
        </label>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-[14px] font-semibold">Answers</legend>
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-1">
              <input value={o} onChange={(e) => setOptions((all) => all.map((x, k) => (k === i ? e.target.value : x)))} maxLength={POLL_ANSWER} aria-label={`Answer ${i + 1}`} placeholder={`Answer ${i + 1}`} className={field} />
              {options.length > 2 && (
                <button type="button" onClick={() => setOptions((all) => all.filter((_, k) => k !== i))} aria-label={`Remove answer ${i + 1}`} className="tap grid h-11 w-11 shrink-0 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink">
                  <Icon name="close" size={16} />
                </button>
              )}
            </div>
          ))}
          {options.length < POLL_MAX && (
            <button type="button" onClick={() => setOptions((all) => [...all, ""])} className="tap inline-flex min-h-[42px] items-center gap-1.5 self-start rounded-xl px-2 text-[15px] font-semibold text-co hover:bg-soft">
              <Icon name="plus" size={16} />
              Add an answer
            </button>
          )}
        </fieldset>
        <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-[15px]">
          <input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} className="h-[18px] w-[18px] accent-[rgb(var(--co))]" />
          People can pick more than one
        </label>
        <fieldset>
          <legend className="mb-1.5 text-[14px] font-semibold">Open for</legend>
          <div className="flex flex-wrap gap-1.5">
            {TIMES.filter((t) => t.h <= maxHours).map((t) => (
              <button key={t.h} type="button" aria-pressed={hours === t.h} onClick={() => setHours(t.h)} className={`tap min-h-[40px] rounded-full px-3.5 text-[14.5px] font-semibold ${hours === t.h ? "bg-ink text-paper" : "bg-soft hover:bg-line"}`}>
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>
        {(err || twice) && (
          <p role="alert" className="rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">
            {twice ? "Two answers are the same. Change one." : err}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="tap min-h-[46px] rounded-xl px-4 font-semibold text-mute hover:bg-soft">
            Cancel
          </button>
          <button type="submit" disabled={!ready || busy} className="press tap min-h-[46px] rounded-xl bg-co px-5 font-semibold text-white disabled:opacity-40">
            Post poll
          </button>
        </div>
      </form>
    </Modal>
  );
}
