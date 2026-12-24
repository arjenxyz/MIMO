"use client";

import { useRef, useState } from "react";
import { MAX_BACKUP, readBackup, writeBackup, type Backup } from "@/lib/backup";
import * as local from "@/lib/store/local";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../ui/Icon";
import { Modal } from "../ui/Modal";

const ROW = "tap flex min-h-[60px] w-full items-center gap-3 px-5 py-3 text-left hover:bg-soft/60 disabled:opacity-60";
const count = (n: number, one: string) => `${n.toLocaleString("en")} ${n === 1 ? one : `${one}s`}`;

function Row({ icon, title, hint, onClick, disabled }: { icon: "download" | "upload"; title: string; hint: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={ROW}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-co">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-[14px] text-mute">{hint}</span>
      </span>
    </button>
  );
}

/** A copy of what this device keeps, as a file; and the way back from that file. */
export function BackupRows() {
  const { user, loadBackup } = useLearner();
  const pick = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"save" | "load" | null>(null);
  const [found, setFound] = useState<{ backup: Backup; fresh: number } | null>(null);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);

  async function save() {
    setBusy("save");
    setNote(null);
    try {
      const id = user?.id ?? null;
      const [settings, answers, practice, packs, progress, attempts, sessions] = await Promise.all([
        local.getSettings(),
        local.allReviews(),
        local.detAnswers(),
        local.localPacks(),
        local.irregularProgress(id),
        local.irregularAttempts(id),
        local.irregularSessions(id),
      ]);
      const text = writeBackup({ account: user?.email ?? null, settings, packs, answers, practice, irregular: { progress, attempts, sessions } });
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `mimo-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      setNote({ bad: true, text: "We could not make the file. Try again." });
    } finally {
      setBusy(null);
    }
  }

  async function look(file: File | undefined) {
    if (!file) return;
    setNote(null);
    setBusy("load");
    try {
      const backup = file.size <= MAX_BACKUP ? readBackup(await file.text()) : null;
      if (!backup) {
        setNote({ bad: true, text: "This is not a MIMO file. Choose the file you downloaded here. Its name starts with “mimo-data”." });
        return;
      }
      const have = new Set((await local.allReviews()).map((r) => r.id));
      setFound({ backup, fresh: backup.answers.filter((r) => !have.has(r.id)).length });
    } catch {
      setNote({ bad: true, text: "We could not read this file. Try again." });
    } finally {
      setBusy(null);
    }
  }

  async function load() {
    if (!found) return;
    setBusy("load");
    try {
      const added = await loadBackup(found.backup);
      setNote({ bad: false, text: added ? `Done. ${count(added, "answer")} came back.` : "Done. Everything was already here." });
    } catch {
      setNote({ bad: true, text: "It did not work. What you had here is still here. Try again." });
    } finally {
      setBusy(null);
      setFound(null);
    }
  }

  const other = !!found?.backup.account && !!user?.email && found.backup.account.toLowerCase() !== user.email.toLowerCase();
  return (
    <>
      <Row icon="download" title={busy === "save" ? "Preparing…" : "Download my data"} hint="A file with your answers and settings from this device." onClick={() => void save()} disabled={!!busy} />
      <Row icon="upload" title="Load my data" hint="Bring your answers back from that file. Nothing is removed." onClick={() => pick.current?.click()} disabled={!!busy} />
      <input
        ref={pick}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label="Choose your MIMO file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void look(file);
        }}
      />
      {note && (
        <p role="status" className={`px-5 py-3 text-[14px] font-medium ${note.bad ? "text-bad" : "text-ok"}`}>
          {note.text}
        </p>
      )}
      {found && (
        <Modal label="Load my data" onClose={() => setFound(null)} dismissible={!busy} width={440}>
          <h2 className="headword text-[25px] leading-tight">Load this file?</h2>
          <ul className="mt-3 flex flex-col gap-1.5 rounded-2xl bg-[#dfe9ff] px-4 py-3 text-[15px]">
            {found.backup.exportedAt && <li>Made on {new Date(found.backup.exportedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</li>}
            <li>
              {count(found.backup.answers.length, "answer")} in the file, <b>{found.fresh ? `${found.fresh.toLocaleString("en")} new here` : "all already here"}</b>
            </li>
            {found.backup.packIds.length > 0 && <li>{count(found.backup.packIds.length, "pack")}</li>}
          </ul>
          <p className="mt-3 text-[15px] leading-relaxed">We add what is missing. Nothing here is removed{user ? ", and your account gets it too" : ""}.</p>
          {other && <p className="mt-3 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">This file is from another account. If it is not yours, don’t load it.</p>}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
            <button type="button" disabled={!!busy} onClick={() => void load()} className="btn btn-primary press min-h-[52px] flex-1 text-[16px]">
              {busy ? "Loading…" : "Load it"}
            </button>
            <button type="button" disabled={!!busy} onClick={() => setFound(null)} className="btn btn-ghost press min-h-[52px] flex-1 text-[16px]">
              Not now
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
