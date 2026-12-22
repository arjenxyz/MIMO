"use client";

import { useState } from "react";
import * as admin from "@/lib/admin";
import { LOCK_LABEL, SECTIONS, type SectionKey, type SectionLocks } from "@/lib/locks";
import { Icon } from "../../ui/Icon";
import { ErrorNote, LockForm, ModuleHeader, Switch, ago } from "../ui";

const ICON: Record<SectionKey, "today" | "packs" | "practice" | "progress" | "search" | "cards" | "pixel"> = {
  today: "today",
  packs: "packs",
  practice: "practice",
  progress: "progress",
  search: "search",
  taboo: "cards",
  place: "pixel",
};

export function Sections({ locks, onChange }: { locks: SectionLocks; onChange: (locks: SectionLocks) => void }) {
  const [editing, setEditing] = useState<SectionKey | null>(null);
  const [busy, setBusy] = useState<SectionKey | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function set(key: SectionKey, locked: boolean, reason?: admin.PackPatch["lock_reason"], note?: string) {
    setBusy(key);
    setErr(null);
    try {
      await admin.setSection(key, locked, reason, note);
      const next = { ...locks };
      if (locked && reason) next[key] = { locked: true, reason, note: note || null, since: new Date().toISOString() };
      else delete next[key];
      onChange(next);
      setEditing(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setErr(/unknown module/i.test(msg) ? `${SECTIONS.find((x) => x.key === key)?.label} can't be locked until the database update for it is applied.` : msg || "Could not change it.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ModuleHeader
        title="Menu sections"
        lead="Lock a section of the menu when it needs work. Learners see it in the menu with a lock and, when they open it, the reason you pick. You can still use every section."
      />
      <ErrorNote>{err}</ErrorNote>
      <ul className="flex flex-col gap-3">
        {SECTIONS.map((s, i) => {
          const lock = locks[s.key];
          const isEditing = editing === s.key;
          return (
            <li
              key={s.key}
              className={`rise card p-4 transition-colors ${lock ? "border-warn/40 bg-warnbg/40" : ""}`}
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <div className="flex items-center gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${lock ? "bg-warnbg text-warn" : "bg-soft text-ink"}`}>
                  <Icon name={lock ? "lock" : ICON[s.key]} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{s.label}</span>
                  <span className={`block truncate text-[13px] ${lock ? "text-warn" : "text-mute"}`}>
                    {lock ? `${LOCK_LABEL[lock.reason]} · locked ${ago(lock.since)}` : "Open to everyone"}
                  </span>
                </span>
                <Switch
                  on={!!lock}
                  label={`Lock ${s.label}`}
                  tone="bg-warn"
                  busy={busy === s.key}
                  onClick={() => (lock ? void set(s.key, false) : setEditing(isEditing ? null : s.key))}
                />
              </div>
              {lock?.note && !isEditing && (
                <p className="mt-3 rounded-xl bg-paper/70 px-3 py-2 text-[14px]">
                  <span className="text-mute">Note: </span>
                  {lock.note}
                </p>
              )}
              {lock && !isEditing && (
                <button type="button" onClick={() => setEditing(s.key)} className="tap mt-2 inline-flex min-h-[36px] items-center gap-1 text-[14px] font-semibold underline-offset-2 hover:underline">
                  <Icon name="edit" size={15} /> Change reason
                </button>
              )}
              {isEditing && (
                <div className="mt-4">
                  <LockForm
                    busy={busy === s.key}
                    initialReason={lock?.reason}
                    initialNote={lock?.note ?? ""}
                    confirmLabel={lock ? "Save" : `Lock ${s.label}`}
                    onConfirm={(reason, note) => void set(s.key, true, reason, note)}
                    onCancel={() => setEditing(null)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
