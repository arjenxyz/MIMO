"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { chatError } from "@/lib/chat";
import { REASON_NAME, type Reason } from "@/lib/bot";
import { Icon } from "../ui/Icon";
import { ErrorNote, Panel, Switch } from "../dev/ui";

type Rules = { spam_on: boolean; links_on: boolean; mute_on: boolean; blocked: string[]; allowed: string[] };
type Strike = { id: number; user_id: string; reason: Reason; at: string };

const field = "min-h-[42px] w-full rounded-lg border border-line bg-paper px-2.5 text-[15px] outline-none focus:border-co";
const small = "tap inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-[14px] font-semibold";

function Words({ title, note, list, placeholder, onChange }: { title: string; note: string; list: string[]; placeholder: string; onChange: (next: string[]) => void }) {
  const [text, setText] = useState("");
  return (
    <div>
      <p className="font-semibold">{title}</p>
      <p className="text-[13px] text-mute">{note}</p>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const more = text.split(",").map((x) => x.trim()).filter(Boolean);
          if (more.length) onChange([...list, ...more]);
          setText("");
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value.slice(0, 200))} aria-label={title} placeholder={placeholder} className={field} />
        <button type="submit" disabled={!text.trim()} className={`${small} bg-co text-white disabled:opacity-50`}>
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

/** What the MIMO bot stops in the chat, the developer's own words, a place to try a text, and the last 24 hours. */
export function ModerationAdmin() {
  const [rules, setRules] = useState<Rules | null>(null);
  const [strikes, setStrikes] = useState<Strike[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [text, setText] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const load = useCallback(async () => {
    const sb = createClient();
    const [r, s, a] = await Promise.all([
      sb.from("bot_rules").select("spam_on,links_on,mute_on,blocked,allowed").maybeSingle(),
      sb.from("bot_strikes").select("id,user_id,reason,at").gt("at", new Date(Date.now() - 86_400_000).toISOString()).order("at", { ascending: false }).limit(50),
      sb.rpc("announcement_members"),
    ]);
    if (r.error || !r.data) return setErr("The bot’s rules can’t be loaded right now.");
    setRules(r.data as Rules);
    setStrikes((s.data as Strike[] | null) ?? []);
    setNames(Object.fromEntries(((a.data as { id: string; name: string }[] | null) ?? []).map((x) => [x.id, x.name])));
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
    if (!error) {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    }
    // The server keeps the words in one simple form.
    void load();
  }
  async function check(e: React.FormEvent) {
    e.preventDefault();
    const { data, error } = await createClient().rpc("bot_try", { p: text });
    setResult(error ? chatError(error.message) : data ? `Stopped: ${REASON_NAME[data as Reason]}.` : "Fine. The bot lets this through.");
  }

  const options = [
    { key: "spam_on", title: "Stop spam", note: "The same message again, floods of letters or words, and more than 5 names." },
    { key: "links_on", title: "Stop link spam", note: "More than 3 links, and invites to Discord, Telegram or WhatsApp groups. Moderators can send them." },
    { key: "mute_on", title: "Mute by itself", note: "In 24 hours: the 3rd stopped message gives 10 minutes, the 5th an hour, the 7th a day. Moderators are never muted." },
  ] as const;

  return (
    <>
      <Panel title="The MIMO bot’s rules" aside={saved ? "saved" : undefined}>
        <ErrorNote>{err}</ErrorNote>
        {rules && (
          <div className="flex flex-col gap-3.5">
            <div>
              <span className="font-semibold">Rude words are always stopped</span>
              <span className="block text-[13px] text-mute">Turkish and English, also with hidden letters like “f*ck”. In every channel, poll, watch room and room name.</span>
            </div>
            {options.map((o) => (
              <div key={o.key} className="flex items-center justify-between gap-3">
                <span>
                  <span className="font-semibold">{o.title}</span>
                  <span className="block text-[13px] text-mute">{o.note}</span>
                </span>
                <Switch on={rules[o.key]} label={o.title} onClick={() => void save({ [o.key]: !rules[o.key] })} />
              </div>
            ))}
          </div>
        )}
      </Panel>

      {rules && (
        <Panel title="Your words">
          <div className="flex flex-col gap-5">
            <Words title="Also stop" note="A star at the end also stops longer forms: spoiler* stops “spoilers”." list={rules.blocked} placeholder="A word or a phrase" onChange={(blocked) => void save({ blocked })} />
            <Words title="Never stop" note="If the bot stops a normal word, add it here." list={rules.allowed} placeholder="A word" onChange={(allowed) => void save({ allowed })} />
            <form onSubmit={(e) => void check(e)}>
              <label className="font-semibold" htmlFor="bot-try">
                Try a message
              </label>
              <p className="text-[13px] text-mute">Nothing is sent and nothing is counted.</p>
              <div className="mt-2 flex gap-2">
                <input
                  id="bot-try"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value.slice(0, 2000));
                    setResult(null);
                  }}
                  className={field}
                />
                <button type="submit" disabled={!text.trim()} className={`${small} bg-soft disabled:opacity-50`}>
                  Try
                </button>
              </div>
              {result && (
                <p role="status" className={`mt-2 text-[14.5px] font-semibold ${result.startsWith("Fine") ? "text-ok" : "text-bad"}`}>
                  {result}
                </p>
              )}
            </form>
          </div>
        </Panel>
      )}

      <Panel title="Stopped in the last 24 hours" aside={`${strikes.length}`}>
        {strikes.length === 0 ? (
          <p className="text-[15px] text-mute">Nothing was stopped.</p>
        ) : (
          <ul className="flex flex-col">
            {strikes.map((s) => (
              <li key={s.id} className="flex items-baseline gap-3 border-t border-line py-2 text-[15px] first:border-0">
                <span className="min-w-0 flex-1 truncate font-semibold">{names[s.user_id] ?? "A member"}</span>
                <span className="text-[14px] text-mute">{REASON_NAME[s.reason] ?? s.reason}</span>
                <time className="text-[13px] text-mute">{new Date(s.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[13px] text-mute">The text of a stopped message isn’t kept. This list empties itself after 24 hours.</p>
      </Panel>
    </>
  );
}
