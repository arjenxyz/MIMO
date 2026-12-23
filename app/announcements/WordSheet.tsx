"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { lookupKeys, wordTokens } from "@/lib/chat";
import type { Entry } from "@/lib/content/types";
import { cardKey } from "@/lib/engine/types";
import { MY_WORDS, useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { EntryView } from "../ui/EntryView";
import { Icon } from "../ui/Icon";
import { Modal, ModalHead } from "../ui/Modal";

/** The words of a message, to pick one without tapping inside the text (for the keyboard, and for small screens). */
export function WordPicker({ text, onPick, onClose }: { text: string; onPick: (word: string) => void; onClose: () => void }) {
  const words = [...new Map(wordTokens(text.replace(/https?:\/\/\S+/g, " ").replace(/@[\p{L}\p{N}_]+/gu, " ")).filter((t) => t.word).map((t) => [t.text.toLowerCase(), t.text])).values()];
  return (
    <Modal onClose={onClose} label="Look up a word" width={420}>
      <ModalHead id="pick-word" title="Look up a word" onClose={onClose} note="You can also tap a word in any message." />
      {words.length === 0 ? (
        <p className="text-[15px] text-mute">There are no English words in this message.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {words.map((w) => (
            <button key={w} type="button" onClick={() => onPick(w)} className="tap min-h-[44px] rounded-xl bg-soft px-3.5 text-[16px] font-medium hover:bg-line">
              {w}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

/** A word tapped in the chat: what it means, how it sounds, and a button to learn it. */
export function WordSheet({ word, onClose }: { word: string; onClose: () => void }) {
  const { packs, cards, saveWord, removeWord, senses } = useLearner();
  const [lemmas, setLemmas] = useState<string[] | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    void remote
      .wordsFor(lookupKeys(word))
      .then((l) => {
        if (stop) return;
        setLemmas(l);
        setPick(l[0] ?? null);
      })
      .catch(() => !stop && setFailed(true));
    return () => {
      stop = true;
    };
  }, [word]);

  useEffect(() => {
    if (!pick) return;
    let stop = false;
    setEntry(null);
    setNote(null);
    // The copy on this device first, then the dictionary.
    const here = [...senses.values()].find((x) => x.entry.lemma === pick)?.entry;
    if (here) return setEntry(here);
    void remote
      .lookupWord(pick)
      .then((e) => {
        if (stop) return;
        if (e) setEntry(e);
        else setFailed(true);
      })
      .catch(() => !stop && setFailed(true));
    return () => {
      stop = true;
    };
    // Saving a word changes `senses`; the open entry stays as it is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick]);

  const saved = Boolean(entry && packs.find((p) => p.id === MY_WORDS)?.entries.some((e) => e.id === entry.id));
  const started = Boolean(entry?.senses.some((s) => cards.has(cardKey(s.id, "recognize"))));

  async function toggle() {
    if (!entry || busy) return;
    setBusy(true);
    setNote(null);
    try {
      if (saved) await removeWord(entry.id);
      else await saveWord(entry);
    } catch {
      setNote("That didn’t work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function ask() {
    setBusy(true);
    const key = lookupKeys(word).at(-1)!;
    const r = await remote.requestWord(key).catch(() => "offline" as const);
    setBusy(false);
    setNote(r === "offline" ? "The request couldn’t be sent right now." : "Thanks! It will show up once the entry is written and checked.");
  }

  return (
    <Modal onClose={onClose} label={`The word ${word}`} width={480}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[14px] first-letter:uppercase leading-none text-co">from the chat: {word}</p>
        <button type="button" onClick={onClose} aria-label="Close" className="tap -mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink">
          <Icon name="close" size={18} />
        </button>
      </div>
      {lemmas && lemmas.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Possible words">
          {lemmas.map((l) => (
            <button key={l} type="button" aria-pressed={l === pick} onClick={() => setPick(l)} className={`tap min-h-[38px] rounded-full px-3.5 text-[15px] font-semibold ${l === pick ? "bg-ink text-paper" : "bg-soft text-ink hover:bg-line"}`}>
              {l}
            </button>
          ))}
        </div>
      )}
      {failed ? (
        <p className="py-3 text-[15px] text-mute">The dictionary can’t be reached right now. Try again in a moment.</p>
      ) : lemmas?.length === 0 ? (
        <div className="py-1">
          <h2 className="headword text-[32px] leading-tight">{word}</h2>
          <p className="mt-2 text-[15px] text-mute">This word isn’t in the MIMO dictionary yet.</p>
          {note ? (
            <p role="status" className="mt-4 text-[15px]">
              {note}
            </p>
          ) : (
            <button type="button" disabled={busy} onClick={() => void ask()} className="btn mt-4 min-h-[48px] border-2 border-line disabled:opacity-50">
              Ask to add it
            </button>
          )}
        </div>
      ) : !entry ? (
        <p className="py-6 text-[15px] text-mute">Loading…</p>
      ) : (
        <>
          <EntryView entry={entry} compact examples={1} />
          <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 border-t border-line bg-paper px-5 py-4 sm:-mx-6 sm:-mb-6 sm:px-6">
            {note && (
              <p role="status" className="mb-2 text-[14px] text-bad">
                {note}
              </p>
            )}
            <button type="button" disabled={busy} onClick={() => void toggle()} aria-pressed={saved} className={`btn press min-h-[50px] w-full justify-center text-[16px] ${saved ? "border-2 border-line" : "btn-primary"} disabled:opacity-60`}>
              <Icon name={saved ? "check" : "plus"} size={18} />
              {saved ? "In My words" : "Add to My words"}
            </button>
            <p className="mt-2 text-center text-[13px] text-mute">
              {started ? "You have started learning this word." : saved ? "It comes up first in your next sessions. Tap again to take it off." : "It will come up first in your next sessions."}{" "}
              <Link href={`/w/${encodeURIComponent(entry.lemma)}`} className="font-semibold text-co">
                Full page
              </Link>
            </p>
          </div>
        </>
      )}
    </Modal>
  );
}
