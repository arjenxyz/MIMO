"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as admin from "@/lib/admin";
import { LOCK_LABEL, lockReason } from "@/lib/locks";
import { Icon } from "../../ui/Icon";
import { ConfirmModal } from "../../ui/Modal";
import { ErrorNote, LockForm, ModuleHeader, ago } from "../ui";
import { NO_FILL } from "@/lib/noFill";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "shown", label: "Shown" },
  { id: "hidden", label: "Hidden" },
  { id: "locked", label: "Locked" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

export function Packs({ packs, setPacks, reload }: { packs: admin.AdminPack[] | null; setPacks: (p: admin.AdminPack[]) => void; reload: () => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (packs ?? []).filter(
      (p) =>
        (filter === "all" || (filter === "shown" && !p.hidden) || (filter === "hidden" && p.hidden) || (filter === "locked" && p.locked)) &&
        (!needle || p.name.toLowerCase().includes(needle) || p.id.includes(needle)),
    );
  }, [packs, filter, q]);
  const count = (f: Filter) =>
    (packs ?? []).filter((p) => f === "all" || (f === "shown" && !p.hidden) || (f === "hidden" && p.hidden) || (f === "locked" && p.locked)).length;
  const current = packs?.find((p) => p.id === openId) ?? null;

  function replace(next: admin.AdminPack) {
    if (!packs) return;
    setPacks(packs.map((p) => (p.id === next.id ? { ...p, ...next } : p)));
  }

  if (current) {
    return <PackDetail key={current.id} pack={current} onBack={() => setOpenId(null)} onSaved={replace} onItemsChanged={reload} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <ModuleHeader
        title="Packs"
        lead="Edit, add, hide or lock word packs. Hiding a pack takes it off the list of packs to add; learners who already have it keep it and their progress."
        action={
          <button type="button" onClick={() => setCreating((c) => !c)} className="press btn btn-primary min-h-[44px] px-4 text-[15px]">
            <Icon name="plus" size={18} /> New pack
          </button>
        }
      />

      {creating && <NewPack onCancel={() => setCreating(false)} onCreated={(p) => { setCreating(false); setPacks([...(packs ?? []), { ...p, items: 0, learners: 0 }]); setOpenId(p.id); }} />}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search packs</span>
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
          <input {...NO_FILL} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search packs" className="input pl-10" />
        </label>
        <div role="radiogroup" aria-label="Show" className="flex gap-1 overflow-x-auto rounded-xl bg-soft p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`tap min-h-[40px] flex-1 whitespace-nowrap rounded-lg px-3 text-[14px] font-medium transition-colors ${
                filter === f.id ? "bg-paper text-ink shadow-sm" : "text-mute hover:text-ink"
              }`}
            >
              {f.label} <span className="tabular-nums text-mute">{packs ? count(f.id) : ""}</span>
            </button>
          ))}
        </div>
      </div>

      {!packs ? (
        <p className="text-mute">Loading packs…</p>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {list.map((p, i) => (
            <li key={p.id} className="rise" style={{ animationDelay: `${Math.min(i, 14) * 20}ms` }}>
              <button type="button" onClick={() => setOpenId(p.id)} className="dev-row tap flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-soft">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${p.locked ? "bg-warnbg text-warn" : p.hidden ? "bg-soft text-mute" : "bg-co/10 text-co"}`}>
                  <Icon name={p.locked ? "lock" : p.hidden ? "eyeOff" : "packs"} size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate font-semibold ${p.hidden ? "text-mute" : ""}`}>{p.name}</span>
                  <span className="block truncate text-[13px] text-mute">
                    {p.items} words · {p.learners} {p.learners === 1 ? "learner" : "learners"}
                  </span>
                </span>
                <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  {p.hidden && <span className="chip text-mute">Hidden</span>}
                  {p.locked && <span className="chip bg-warnbg text-warn">{LOCK_LABEL[lockReason(p.lock_reason)]}</span>}
                </span>
                <Icon name="arrow" size={16} className="shrink-0 text-mute" />
              </button>
            </li>
          ))}
          {!list.length && <li className="px-4 py-6 text-center text-mute">No pack here.</li>}
        </ul>
      )}
    </div>
  );
}

function NewPack({ onCancel, onCreated }: { onCancel: () => void; onCreated: (p: admin.AdminPack) => void }) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function create() {
    setBusy(true);
    setErr(null);
    try {
      onCreated(await admin.createPack(name.trim(), desc.trim()));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not create the pack.");
      setBusy(false);
    }
  }
  return (
    <section className="pop card flex flex-col gap-3 p-5">
      <h2 className="font-semibold">New pack</h2>
      <p className="-mt-2 text-[14px] text-mute">It starts hidden, so nobody sees it until you add words and show it.</p>
      <label className="flex flex-col gap-1.5">
        <span className="label">Name</span>
        <input {...NO_FILL} value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} placeholder="For example: Travel words" className="input" autoFocus />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="label">Description (optional)</span>
        <input {...NO_FILL} value={desc} onChange={(e) => setDesc(e.target.value.slice(0, 280))} className="input" />
      </label>
      <ErrorNote>{err}</ErrorNote>
      <div className="flex gap-2">
        <button type="button" disabled={busy || !name.trim()} onClick={() => void create()} className="press btn btn-primary flex-1">
          {busy ? "Creating…" : "Create pack"}
        </button>
        <button type="button" onClick={onCancel} className="btn btn-ghost">
          Cancel
        </button>
      </div>
    </section>
  );
}

function PackDetail({
  pack,
  onBack,
  onSaved,
  onItemsChanged,
}: {
  pack: admin.AdminPack;
  onBack: () => void;
  onSaved: (p: admin.AdminPack) => void;
  onItemsChanged: () => void;
}) {
  const [name, setName] = useState(pack.name);
  const [desc, setDesc] = useState(pack.description ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);
  const [items, setItems] = useState<admin.PackItem[] | null>(null);
  const dirty = name.trim() !== pack.name || desc.trim() !== (pack.description ?? "");

  useEffect(() => {
    admin.packItems(pack.id).then(setItems).catch((e) => setErr(e instanceof Error ? e.message : "Could not read the words."));
  }, [pack.id]);

  async function save(patch: admin.PackPatch, key: string) {
    setBusy(key);
    setErr(null);
    try {
      const next = await admin.updatePack(pack.id, patch);
      onSaved({ ...pack, ...next });
      setLocking(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(null);
    }
  }

  function itemsChanged(next: admin.PackItem[]) {
    setItems(next);
    onSaved({ ...pack, items: next.length });
    onItemsChanged();
  }

  return (
    <div className="dev-sheet flex flex-col gap-4">
      <button type="button" onClick={onBack} className="tap inline-flex min-h-[40px] items-center gap-1.5 self-start text-[14px] font-semibold text-mute hover:text-ink">
        <Icon name="back" size={18} /> All packs
      </button>
      <ModuleHeader
        title={pack.name}
        lead={`${pack.items} words · ${pack.learners} ${pack.learners === 1 ? "learner" : "learners"} · version ${pack.version}${pack.updated_at ? ` · changed ${ago(pack.updated_at)}` : ""}`}
      />
      <ErrorNote>{err}</ErrorNote>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className={`rise card p-4 ${pack.hidden ? "" : ""}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] text-mute">Visibility</p>
              <p className="font-serif text-[22px] font-bold leading-tight">{pack.hidden ? "Hidden" : "Shown"}</p>
              <p className="mt-1 text-[13px] text-mute">
                {pack.hidden ? "Not in the list of packs to add. Learners who have it keep it." : "Anyone can add it."}
              </p>
            </div>
            <Icon name={pack.hidden ? "eyeOff" : "eye"} size={22} className="mt-1 shrink-0 text-mute" />
          </div>
          <button
            type="button"
            disabled={busy === "hidden" || (pack.hidden && !pack.items)}
            onClick={() => void save({ hidden: !pack.hidden }, "hidden")}
            className="press btn btn-ghost mt-3 min-h-[42px] w-full text-[15px]"
          >
            {busy === "hidden" ? "Saving…" : pack.hidden ? "Show this pack" : "Hide this pack"}
          </button>
          {pack.hidden && !pack.items && <p className="mt-2 text-[13px] text-mute">Add words before you show it.</p>}
        </section>

        <section className={`rise card p-4 ${pack.locked ? "border-warn/40 bg-warnbg/40" : ""}`} style={{ animationDelay: "40ms" }}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] text-mute">Lock</p>
              <p className={`font-serif text-[22px] font-bold leading-tight ${pack.locked ? "text-warn" : ""}`}>
                {pack.locked ? LOCK_LABEL[lockReason(pack.lock_reason)] : "Open"}
              </p>
              <p className="mt-1 text-[13px] text-mute">
                {pack.locked
                  ? `Locked ${ago(pack.locked_at)}. Learners can't add it, get no new words from it, and see the reason.`
                  : "Lock it while you fix it. Learners keep their progress."}
              </p>
            </div>
            <Icon name="lock" size={22} className={`mt-1 shrink-0 ${pack.locked ? "text-warn" : "text-mute"}`} />
          </div>
          {pack.locked && pack.lock_note && !locking && (
            <p className="mt-2 rounded-xl bg-paper/70 px-3 py-2 text-[14px]">
              <span className="text-mute">Note: </span>
              {pack.lock_note}
            </p>
          )}
          {locking ? (
            <div className="mt-3">
              <LockForm
                busy={busy === "lock"}
                initialReason={pack.lock_reason ?? "updating"}
                initialNote={pack.lock_note ?? ""}
                confirmLabel={pack.locked ? "Save" : "Lock pack"}
                onConfirm={(reason, note) => void save({ locked: true, lock_reason: reason, lock_note: note }, "lock")}
                onCancel={() => setLocking(false)}
              />
            </div>
          ) : (
            <div className="mt-3 flex gap-2">
              {pack.locked && (
                <button type="button" disabled={busy === "lock"} onClick={() => void save({ locked: false }, "lock")} className="press btn btn-primary min-h-[42px] flex-1 text-[15px]">
                  {busy === "lock" ? "Saving…" : "Unlock"}
                </button>
              )}
              <button type="button" onClick={() => setLocking(true)} className="press btn btn-ghost min-h-[42px] flex-1 text-[15px]">
                {pack.locked ? "Change reason" : "Lock with a reason"}
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="rise card flex flex-col gap-3 p-5" style={{ animationDelay: "80ms" }}>
        <h2 className="font-semibold">Details</h2>
        <label className="flex flex-col gap-1.5">
          <span className="label">Name</span>
          <input {...NO_FILL} value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} className="input" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">Description</span>
          <textarea {...NO_FILL} value={desc} onChange={(e) => setDesc(e.target.value.slice(0, 280))} rows={2} className="input min-h-[72px] resize-none py-3" />
        </label>
        <div className="flex gap-2">
          <button type="button" disabled={!dirty || !name.trim() || busy === "details"} onClick={() => void save({ name: name.trim(), description: desc.trim() }, "details")} className="press btn btn-primary">
            {busy === "details" ? "Saving…" : "Save changes"}
          </button>
          {dirty && (
            <button type="button" onClick={() => { setName(pack.name); setDesc(pack.description ?? ""); }} className="btn btn-ghost">
              Undo
            </button>
          )}
        </div>
      </section>

      <Words packId={pack.id} items={items} onChange={itemsChanged} onError={setErr} />
    </div>
  );
}

function Words({
  packId,
  items,
  onChange,
  onError,
}: {
  packId: string;
  items: admin.PackItem[] | null;
  onChange: (items: admin.PackItem[]) => void;
  onError: (e: string | null) => void;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<admin.SenseHit[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const seq = useRef(0);
  const inPack = useMemo(() => new Set((items ?? []).map((i) => i.sense_id)), [items]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setHits(null);
      return;
    }
    const n = ++seq.current;
    const t = setTimeout(() => {
      admin
        .searchSenses(term)
        .then((r) => n === seq.current && setHits(r))
        .catch((e) => onError(e instanceof Error ? e.message : "Search failed."));
    }, 220);
    return () => clearTimeout(t);
  }, [q, onError]);

  async function add(senseId: string) {
    setBusy(senseId);
    onError(null);
    try {
      onChange(await admin.addToPack(packId, senseId));
    } catch (e) {
      onError(e instanceof Error ? e.message : "Could not add it.");
    } finally {
      setBusy(null);
    }
  }
  async function remove(senseId: string) {
    setBusy(senseId);
    onError(null);
    try {
      onChange(await admin.removeFromPack(packId, senseId));
      setConfirm(null);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Could not remove it.");
    } finally {
      setBusy(null);
    }
  }

  const shown = (items ?? []).filter((i) => !filter.trim() || i.lemma.toLowerCase().includes(filter.trim().toLowerCase()) || (i.tr ?? "").toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <section className="rise card flex flex-col gap-3 p-5" style={{ animationDelay: "120ms" }}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">Words</h2>
        <span className="text-[13px] text-mute">{items ? `${items.length} in this pack` : "Loading…"}</span>
      </div>

      <label className="relative">
        <span className="label mb-1.5 block">Add a word</span>
        <input {...NO_FILL} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type an English word" className="input" />
      </label>
      {hits && (
        <ul className="pop flex max-h-[320px] flex-col overflow-y-auto rounded-xl border border-line">
          {hits.map((h) => {
            const added = inPack.has(h.sense_id);
            return (
              <li key={h.sense_id} className="flex items-center gap-3 border-b border-line px-3 py-2 last:border-0">
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{h.lemma}</span>
                  <span className="text-[13px] text-mute"> · {h.pos ?? "word"}{h.cefr ? ` · ${h.cefr.toUpperCase()}` : ""}</span>
                  <span lang="tr" className="block truncate text-[14px] text-mute">{h.tr ?? "No meaning yet"}</span>
                </span>
                <button
                  type="button"
                  disabled={added || busy === h.sense_id}
                  onClick={() => void add(h.sense_id)}
                  className={`tap min-h-[36px] shrink-0 rounded-lg px-3 text-[14px] font-semibold ${added ? "text-ok" : "bg-co/10 text-co hover:bg-co/20"}`}
                >
                  {added ? "In pack" : busy === h.sense_id ? "Adding…" : "Add"}
                </button>
              </li>
            );
          })}
          {!hits.length && <li className="px-3 py-3 text-[14px] text-mute">No live word starts with “{q.trim()}”.</li>}
        </ul>
      )}

      {items && items.length > 12 && (
        <label>
          <span className="sr-only">Filter words in this pack</span>
          <input {...NO_FILL} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter words in this pack" className="input min-h-[42px]" />
        </label>
      )}

      {items && (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {shown.map((i) => (
            <li key={i.sense_id} className="flex items-center gap-3 px-3 py-2">
              <span className="w-8 shrink-0 text-right text-[12px] tabular-nums text-mute">{i.position}</span>
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{i.lemma}</span>
                {i.pos && <span className="text-[13px] text-mute"> · {i.pos}</span>}
                <span lang="tr" className="block truncate text-[14px] text-mute">{i.tr ?? "—"}</span>
              </span>
              <button type="button" aria-label={`Remove ${i.lemma}`} onClick={() => setConfirm(i.sense_id)} className="tap grid h-9 w-9 shrink-0 place-items-center rounded-lg text-mute hover:bg-badbg hover:text-bad">
                <Icon name="trash" size={17} />
              </button>
            </li>
          ))}
          {!shown.length && <li className="px-3 py-4 text-center text-[14px] text-mute">{items.length ? "No word matches." : "No words yet. Add some above."}</li>}
        </ul>
      )}
      <p className="text-[13px] text-mute">Removing a word takes it out of this pack only. Learners keep their answers for it.</p>
      {confirm && (
        <ConfirmModal
          title={`Remove “${items?.find((i) => i.sense_id === confirm)?.lemma ?? "this word"}”?`}
          text="It leaves this pack only. Learners keep their answers for it."
          icon={<Icon name="trash" size={24} />}
          confirm="Remove"
          cancel="Keep"
          busy={busy === confirm}
          busyLabel="Removing…"
          onCancel={() => setConfirm(null)}
          onConfirm={() => void remove(confirm)}
        />
      )}
    </section>
  );
}
