"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { chatError, type Role } from "@/lib/chat";
import { channelSlug, type Category } from "@/lib/dock";
import { Icon } from "../../ui/Icon";
import { ConfirmModal, Modal, ModalHead } from "../../ui/Modal";
import { call } from "./data";
import { Field, Problem, btn, input } from "./parts";

function Buttons({ busy, can, label, onCancel }: { busy: boolean; can: boolean; label: string; onCancel: () => void }) {
  return (
    <div className="mt-5 flex justify-end gap-2">
      <button type="button" onClick={onCancel} className={btn.soft}>
        Cancel
      </button>
      <button type="submit" disabled={busy || !can} className={btn.main}>
        {busy ? "One moment…" : label}
      </button>
    </div>
  );
}

/** A new channel: a name, a place, and who sees it. The rest is in its settings. */
export function NewChannelModal({ categories, roles, taken, category = null, onClose, onMade }: { categories: Category[]; roles: Role[]; taken: string[]; category?: number | null; onClose: () => void; onMade: (id: string) => void }) {
  const [name, setName] = useState("");
  const [cat, setCat] = useState(category);
  const [role, setRole] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = channelSlug(name).replace(/-+$/, "");
  const used = taken.includes(id);
  return (
    <Modal onClose={onClose} labelledBy="new-channel" width={460}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          void call("channel_edit", { p: { new: true, id, name: id, category_id: cat, read_role: role, write_role: role } }).then((x) => {
            setBusy(false);
            if (x) setErr(x);
            else onMade(id);
          });
        }}
      >
        <ModalHead id="new-channel" title="Make a channel" onClose={onClose} />
        <Problem>{used ? "There is a channel with this name already." : err}</Problem>
        <div className="flex flex-col gap-4">
          <Field label="Channel name">
            <span className="relative block">
              <Icon name="hash" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
              <input autoFocus value={name} onChange={(e) => (setName(channelSlug(e.target.value)), setErr(null))} placeholder="book-club" autoComplete="off" className={`${input} pl-10`} />
            </span>
          </Field>
          <Field label="Category">
            <select value={cat ?? ""} onChange={(e) => setCat(e.target.value ? Number(e.target.value) : null)} className={input}>
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Who can see it" note={role === null ? undefined : "Other members don’t see this channel."}>
            <select value={role ?? ""} onChange={(e) => setRole(e.target.value ? Number(e.target.value) : null)} className={input}>
              <option value="">Every member</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  Only {r.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Buttons busy={busy} can={id.length >= 2 && !used} label="Make channel" onCancel={onClose} />
      </form>
    </Modal>
  );
}

/** A new category, or a new name for one. */
export function CategoryModal({ category, onClose, onDone }: { category: Category | null; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal onClose={onClose} labelledBy="category" width={420}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          void call("category_save", { p_id: category?.id ?? null, p_name: name }).then((x) => {
            setBusy(false);
            if (x) setErr(x);
            else onDone();
          });
        }}
      >
        <ModalHead id="category" title={category ? "Change the category" : "Make a category"} note={category ? undefined : "A category is a heading. Channels stand under it."} onClose={onClose} />
        <Problem>{err}</Problem>
        <Field label="Category name">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, 30))} placeholder="Study rooms" autoComplete="off" className={input} />
        </Field>
        <Buttons busy={busy} can={Boolean(name.trim()) && name.trim() !== category?.name} label={category ? "Save" : "Make category"} onCancel={onClose} />
      </form>
    </Modal>
  );
}

export type Going = { kind: "channel"; id: string; name: string } | { kind: "category"; id: number; name: string };

/** Asks before a channel or a category is deleted. */
export function DeleteModal({ what, onClose, onDone }: { what: Going; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const channel = what.kind === "channel";
  useEffect(() => {
    if (channel) void createClient().from("chat_messages").select("id", { count: "exact", head: true }).eq("channel", what.id).then((r) => setCount(r.count ?? null));
  }, [channel, what.id]);
  const all = count === 0 ? "It has no messages." : count === 1 ? "Its 1 message is deleted too." : count ? `Its ${count} messages are deleted too.` : "Its messages are deleted too.";
  return (
    <ConfirmModal
      title={channel ? `Delete #${what.name}?` : `Delete “${what.name}”?`}
      text={err ? <span className="font-semibold text-bad">{err}</span> : channel ? `${all} You can’t bring it back. To only hide it, archive it.` : "Only the heading goes. Its channels stay, at the top of the list."}
      confirm={channel ? "Delete channel" : "Delete category"}
      busy={busy}
      busyLabel="Deleting…"
      onCancel={onClose}
      onConfirm={() => {
        setBusy(true);
        const run = channel ? createClient().rpc("channel_delete", { p_id: what.id }) : createClient().rpc("category_delete", { p_id: what.id });
        void run.then(({ error }) => {
          setBusy(false);
          if (error) setErr(chatError(error.message));
          else onDone();
        });
      }}
    />
  );
}
