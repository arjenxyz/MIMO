"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { chatError } from "@/lib/chat";
import { REASON_NAME, type Reason } from "@/lib/bot";
import { Icon } from "../../ui/Icon";
import { ArjensanAvatar } from "../ArjensanFace";
import type { Dock } from "./data";
import { Block, Empty, Page, Problem, Toggle, btn, input } from "./parts";

type Rules = { spam_on: boolean; links_on: boolean; mute_on: boolean; blocked: string[]; allowed: string[] };
type Strike = { id: number; user_id: string; reason: Reason; at: string };

function Words({ title, note, list, placeholder, onChange }: { title: string; note: string; list: string[]; placeholder: string; onChange: (next: string[]) => void }) {
  const [text, setText] = useState("");
  return (
    <div>
      <p className="text-[16px] font-semibold">{title}</p>
      <p className="text-[14px] leading-snug text-mute">{note}</p>
      <form
        className="mt-2.5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const more = text.split(",").map((x) => x.trim()).filter(Boolean);
          if (more.length) onChange([...list, ...more]);
          setText("");
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value.slice(0, 200))} aria-label={title} placeholder={placeholder} className={input} />
        <button type="submit" disabled={!text.trim()} className={btn.main}>
          Add
        </button>
      </form>
      {list.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {list.map((w) => (
            <li key={w}>
              <button type="button" onClick={() => onChange(list.filter((x) => x !== w))} aria-label={`Remove ${w}`} className="tap inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-soft pl-3 pr-2.5 text-[14px] font-medium hover:bg-line">
                {w} <Icon name="close" size={13} className="text-mute" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** What ARJENSAN stops in the chat, the developer's own words, a place to try a text, and the last 24 hours. */
export function AutoGuard({ d }: { d: Dock }) {
  const [rules, setRules] = useState<Rules | null>(null);
  const [strikes, setStrikes] = useState<Strike[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const load = useCallback(async () => {
    const sb = createClient();
    const [r, s] = await Promise.all([
      sb.from("bot_rules").select("spam_on,links_on,mute_on,blocked,allowed").maybeSingle(),
      sb.from("bot_strikes").select("id,user_id,reason,at").gt("at", new Date(Date.now() - 86_400_000).toISOString()).order("at", { ascending: false }).limit(50),
    ]);
    if (r.error || !r.data) return setErr("ARJENSAN’s rules can’t be loaded right now.");
    setRules(r.data as Rules);
    setStrikes((s.data as Strike[] | null) ?? []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function save(patch: Partial<Rules>) {
    if (!rules) return;
    const next = { ...rules, ...patch };
    setRules(next);
    const { error } = await createClient().rpc("bot_rules_save", { p: next });
    setErr(error ? chatError(error.message) : null);
    // The server keeps the words in one simple form.
    void load();
  }
  async function check(e: React.FormEvent) {
    e.preventDefault();
    const { data, error } = await createClient().rpc("bot_try", { p: text });
    setResult(error ? chatError(error.message) : data ? `Stopped: ${REASON_NAME[data as Reason]}.` : "Fine. ARJENSAN lets this through.");
  }

  const options = [
    { key: "spam_on", title: "Stop spam", note: "The same message again, floods of letters or words, and more than 5 names." },
    { key: "links_on", title: "Stop link spam", note: "More than 3 links, and invites to Discord, Telegram or WhatsApp groups. Moderators can send them." },
    { key: "mute_on", title: "Mute by itself", note: "Rude words and invites: no warning. Spam: one warning. Then 10 minutes, an hour, a day and 3 days, all in 24 hours. Moderators are never muted." },
  ] as const;

  return (
    <Page title="ARJENSAN" lead="The guard of The Dock. It reads every message before it is sent, and stops the bad ones without mercy. Nobody sees them." action={<ArjensanAvatar awake />}>
      <Problem>{err}</Problem>
      <Block title="Rules">
        <div className="mb-3 flex items-start gap-3 rounded-2xl bg-[#dfe9ff] px-4 py-3">
          <Icon name="lock" size={18} className="mt-0.5 shrink-0 text-co" />
          <p className="text-[15px] leading-snug">
            <span className="font-semibold">Rude words are always stopped.</span> In Turkish and English, also with hidden letters like “f*ck”, in every channel, poll and watch room.
          </p>
        </div>
        {options.map((o) => (
          <Toggle key={o.key} title={o.title} note={o.note} on={rules?.[o.key] ?? false} disabled={!rules} onClick={() => void save({ [o.key]: !rules?.[o.key] })} />
        ))}
      </Block>
      {rules && (
        <Block title="Your words">
          <div className="flex flex-col gap-6">
            <Words title="Also stop" note="A star at the end also stops longer forms: spoiler* stops “spoilers”." list={rules.blocked} placeholder="A word or a phrase" onChange={(blocked) => void save({ blocked })} />
            <Words title="Never stop" note="If ARJENSAN stops a normal word, add it here." list={rules.allowed} placeholder="A word" onChange={(allowed) => void save({ allowed })} />
          </div>
        </Block>
      )}
      <Block title="Try a message" note="Nothing is sent and nothing is counted.">
        <form className="flex gap-2" onSubmit={(e) => void check(e)}>
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value.slice(0, 2000));
              setResult(null);
            }}
            aria-label="Try a message"
            placeholder="Write something"
            className={input}
          />
          <button type="submit" disabled={!text.trim()} className={btn.soft}>
            Try
          </button>
        </form>
        {result && (
          <p role="status" className={`mt-2.5 inline-flex items-center gap-1.5 text-[15px] font-semibold ${result.startsWith("Fine") ? "text-ok" : "text-bad"}`}>
            <Icon name={result.startsWith("Fine") ? "check" : "block"} size={17} /> {result}
          </p>
        )}
      </Block>
      <Block title="Stopped in the last 24 hours" note="The text isn’t kept. This list empties itself." aside={strikes.length}>
        {strikes.length === 0 ? (
          <Empty icon="check">Nothing was stopped.</Empty>
        ) : (
          <ul>
            {strikes.map((s) => (
              <li key={s.id} className="flex min-h-[46px] items-center gap-3 border-t border-line py-1.5 text-[15.5px] first:border-0">
                <span className="min-w-0 flex-1 truncate font-semibold">{d.accounts.find((a) => a.id === s.user_id)?.name ?? "A member"}</span>
                <span className="text-[14.5px] text-mute">{REASON_NAME[s.reason] ?? s.reason}</span>
                <time className="text-[14px] tabular-nums text-mute">{new Date(s.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time>
              </li>
            ))}
          </ul>
        )}
      </Block>
    </Page>
  );
}
