"use client";

import { useRef, useState } from "react";
import { MESSAGE_COLUMNS, previewText, type ChatChannel, type ChatMessage } from "@/lib/chat";
import { useAccounts } from "@/lib/accounts";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "../ui/Icon";
import { PixelFriend } from "../ui/pond/PixelFriend";
import { dayLabel } from "./Chat";
import { EmoteText } from "./Emote";
import { Face, MemberList, SectionLabel, roleColor, type Member, type RoleTag } from "./Members";

/** The text of a message with the searched words marked. */
function Hit({ text, term }: { text: string; term: string }) {
  const at = text.toLowerCase().indexOf(term.toLowerCase());
  // A little of what stands before the words, so they are never cut off.
  const from = at > 60 ? text.indexOf(" ", at - 40) + 1 : 0;
  if (at < 0 || text.includes(":")) return <EmoteText text={text} line />;
  return (
    <>
      {from > 0 && "… "}
      {text.slice(from, at)}
      <mark className="rounded bg-hl px-0.5 text-[#14213d]">{text.slice(at, at + term.length)}</mark>
      {text.slice(at + term.length)}
    </>
  );
}

/** The right side: one search field for people and messages, and under it who's here. */
export function SidePanel({
  myKey,
  onPick,
  onPerson,
  tag,
  onGo,
  focus = false,
}: {
  myKey: string | null;
  onPick: (m: Member) => void;
  /** Opens the card of an account. */
  onPerson: (id: string) => void;
  tag: (m: Member) => RoleTag;
  onGo: (channel: ChatChannel, id: number, thread: number | null) => void;
  /** Begin in the search field. */
  focus?: boolean;
}) {
  const accounts = useAccounts();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ term: string; list: ChatMessage[] | null; bad?: boolean } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const term = q.trim();
  const people = term ? accounts.filter((a) => a.name.toLowerCase().includes(term.toLowerCase())).slice(0, 6) : [];

  const latest = useRef("");
  async function search() {
    if (term.length < 2) return;
    latest.current = term;
    setFound({ term, list: null });
    const sb = createClient();
    const [hits, blocks] = sb
      ? await Promise.all([
          sb
            .from("chat_messages")
            .select(MESSAGE_COLUMNS)
            .ilike("body", `%${term.replace(/[%_\\,()]/g, " ")}%`)
            .order("created_at", { ascending: false })
            .limit(30),
          sb.from("chat_blocks").select("blocked_id"),
        ])
      : [];
    if (latest.current !== term) return;
    if (!hits || hits.error) return setFound({ term, list: [], bad: true });
    const hidden = new Set(((blocks?.data as { blocked_id: string }[] | null) ?? []).map((b) => b.blocked_id));
    setFound({ term, list: ((hits.data as unknown as ChatMessage[] | null) ?? []).filter((m) => !m.author_id || !hidden.has(m.author_id)) });
  }
  const clear = () => {
    latest.current = "";
    setQ("");
    setFound(null);
    field.current?.focus();
  };
  const shown = found?.term === term ? found : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="-mx-4 flex h-16 shrink-0 items-center px-4 shadow-[0_1px_0_rgb(var(--ink)/0.06)]">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
          className="flex w-full items-center gap-2 rounded-xl bg-paper pl-3 pr-1 ring-1 ring-line focus-within:ring-2 focus-within:ring-co"
        >
          <Icon name="search" size={17} className="shrink-0 text-mute" />
          <input
            ref={field}
            autoFocus={focus}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Escape" || !q) return;
              e.stopPropagation();
              clear();
            }}
            enterKeyHint="search"
            placeholder="Search The Dock"
            aria-label="Search messages and people"
            className="min-h-[42px] min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute md:text-[15px]"
          />
          {q && (
            <button type="button" onClick={clear} aria-label="Clear the search" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-lg text-mute hover:text-ink">
              <Icon name="close" size={15} />
            </button>
          )}
        </form>
      </div>
      {!term ? (
        <MemberList myKey={myKey} onPick={onPick} tag={tag} />
      ) : (
        <div className="list-scroll min-h-0 flex-1 overflow-y-auto pb-4 pt-2">
          {people.length > 0 && (
            <section className="mb-2">
              <SectionLabel count={people.length}>People</SectionLabel>
              {people.map((p) => {
                const m: Member = { key: p.id, name: p.name, pic: p.avatar, role: p.developer ? "developer" : "verified", joined: p.joined, online: false, you: p.id === myKey };
                return (
                  <button key={p.id} type="button" onClick={() => onPerson(p.id)} className="tap flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 text-left hover:bg-ink/[0.05]">
                    <Face m={m} size={32} />
                    <span className={`min-w-0 flex-1 truncate text-[14.5px] font-medium ${p.developer ? "text-co" : tag(m) ? "role-name" : ""}`} style={p.developer ? undefined : roleColor(tag(m))}>
                      {p.name}
                    </span>
                  </button>
                );
              })}
            </section>
          )}
          <SectionLabel count={shown?.list?.length || undefined}>Messages</SectionLabel>
          {!shown ? (
            term.length < 2 ? (
              <p className="px-2 text-[14px] text-mute">Write one more letter to search the messages.</p>
            ) : (
              <button type="button" onClick={() => void search()} className="tap flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 text-left text-[14.5px] hover:bg-ink/[0.05]">
                <Icon name="search" size={17} className="shrink-0 text-co" />
                <span className="min-w-0 flex-1 truncate">
                  Find <strong>“{term}”</strong>
                </span>
                <kbd className="hidden rounded-md bg-ink/[0.06] px-1.5 py-0.5 font-sans text-[12px] font-semibold text-mute lg:inline">Enter</kbd>
              </button>
            )
          ) : shown.list === null ? (
            <p role="status" className="px-2 text-[14px] text-mute">
              Searching…
            </p>
          ) : shown.list.length === 0 ? (
            <div role="status" className="flex flex-col items-center gap-3 py-6 text-center">
              <PixelFriend who="snail" scale={4} />
              <p className="px-2 text-[14.5px] text-mute">{shown.bad ? "The search didn’t work. Try again." : <>No message with “{term}”.</>}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5 pt-1">
              {shown.list.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onGo(m.channel, m.id, m.thread_root)} className="tap w-full rounded-xl bg-paper px-3 py-2.5 text-left ring-1 ring-line hover:ring-co/50">
                    <span className="flex items-baseline gap-2 text-[12.5px] text-mute">
                      <span className="min-w-0 truncate text-[13.5px] font-semibold text-ink">{m.author_name}</span>
                      <span className="ml-auto shrink-0">{dayLabel(new Date(m.created_at))}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-3 text-[14.5px] leading-snug [overflow-wrap:anywhere]">
                      <Hit text={previewText(m.body)} term={term} />
                    </span>
                    <span className="mt-1 block text-[12.5px] font-medium text-co">#{m.channel}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
