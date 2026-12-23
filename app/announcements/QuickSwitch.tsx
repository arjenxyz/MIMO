"use client";

import { useRef, useState } from "react";
import { Icon } from "../ui/Icon";
import { Modal } from "../ui/Modal";
import type { Account } from "./Members";

type Row = { key: string; label: string; note: string; icon: "hash" | "user"; unread: number; go: () => void };

/** Ctrl+K: type a few letters to jump to a channel or open someone's card. */
export function QuickSwitch({
  channels,
  people,
  onChannel,
  onPerson,
  onClose,
}: {
  channels: { id: string; name: string; topic: string; unread: number }[];
  people: Account[];
  onChannel: (id: string) => void;
  onPerson: (id: string) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const t = q.trim().replace(/^[#@]/, "").toLowerCase();
  const first = (name: string) => (name.toLowerCase().startsWith(t) ? 0 : 1);
  const rows: Row[] = [
    ...channels
      .filter((c) => c.name.toLowerCase().includes(t))
      .sort((a, b) => first(a.name) - first(b.name) || Number(b.unread > 0) - Number(a.unread > 0))
      .map((c) => ({ key: `c${c.id}`, label: c.name, note: c.topic, icon: "hash" as const, unread: c.unread, go: () => onChannel(c.id) })),
    ...(t
      ? people
          .filter((p) => p.name.toLowerCase().includes(t))
          .sort((a, b) => first(a.name) - first(b.name))
          .slice(0, 6)
          .map((p) => ({ key: `p${p.id}`, label: p.name, note: "member", icon: "user" as const, unread: 0, go: () => onPerson(p.id) }))
      : []),
  ];
  const on = Math.min(at, rows.length - 1);
  function move(by: number) {
    const next = (on + by + rows.length) % rows.length;
    setAt(next);
    document.getElementById(`jump-${next}`)?.scrollIntoView({ block: "nearest" });
  }
  return (
    <Modal onClose={onClose} label="Jump to" width={480} initialFocus={input}>
      <label className="flex items-center gap-2 rounded-xl border-2 border-line bg-paper px-3 focus-within:border-co">
        <Icon name="search" size={18} className="shrink-0 text-mute" />
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (!rows.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              move(e.key === "ArrowDown" ? 1 : -1);
            }
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              rows[on].go();
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls="jump-list"
          aria-activedescendant={rows.length ? `jump-${on}` : undefined}
          placeholder="Where do you want to go?"
          aria-label="Find a channel or a person"
          autoComplete="off"
          className="min-h-[50px] min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-mute"
        />
      </label>
      <ul id="jump-list" role="listbox" aria-label="Results" className="mt-3 flex max-h-[320px] flex-col gap-0.5 overflow-y-auto">
        {rows.map((r, i) => (
          <li
            key={r.key}
            id={`jump-${i}`}
            role="option"
            aria-selected={i === on}
            onClick={r.go}
            onMouseMove={() => setAt(i)}
            className={`tap flex min-h-[46px] shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3 ${i === on ? "bg-soft" : ""}`}
          >
            <Icon name={r.icon} size={18} className={`shrink-0 ${i === on ? "text-co" : "text-mute"}`} />
            <span className={`shrink-0 text-[16px] ${r.unread ? "font-bold" : "font-medium"}`}>{r.label}</span>
            <span className="min-w-0 flex-1 truncate text-[13.5px] text-mute">{r.note}</span>
            {r.unread > 0 && <span className="rounded-full bg-co px-1.5 text-[12px] font-semibold tabular-nums text-white">{r.unread > 99 ? "99+" : r.unread}</span>}
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="mt-3 px-1 text-[15px] text-mute">Nothing with that name.</p>}
    </Modal>
  );
}
