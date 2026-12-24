"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { chatError, type Role } from "@/lib/chat";
import { Icon } from "../../ui/Icon";
import { ConfirmModal } from "../../ui/Modal";
import { call, moved, type Dock } from "./data";
import { Arrows, Block, Empty, Face, Field, Page, Problem, SaveBar, Search, Toggle, btn, input } from "./parts";

type Draft = Omit<Role, "id"> & { id: number | null };
const COLOURS = ["#3b5bdb", "#0b7285", "#2b8a3e", "#5c940d", "#e67700", "#d9480f", "#c92a2a", "#c2255c", "#862e9c", "#495057"];
const args = (r: Draft) => ({ p_id: r.id, p_name: r.name.trim(), p_color: r.color, p_position: r.position, p_can_pin: r.can_pin, p_can_moderate: r.can_moderate });
const power = (r: Draft) => (r.can_moderate ? "Can delete messages and mute" : r.can_pin ? "Can pin messages" : "Colour only");

function Editor({ d, first, onBack, onMade }: { d: Dock; first: Draft; onBack: () => void; onMade: (id: number) => void }) {
  const [r, setR] = useState(first);
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const isNew = first.id === null;
  const dirty = (["name", "color", "can_pin", "can_moderate"] as const).some((k) => r[k] !== first[k]);
  const has = (id: string) => d.given.some((g) => g.user_id === id && g.role_id === first.id);
  const people = d.accounts.filter((a) => !a.developer && a.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => Number(has(b.id)) - Number(has(a.id)));
  return (
    <Page title={isNew ? "New role" : first.name} back={{ label: "Roles", onClick: onBack }}>
      <Problem>{err}</Problem>
      <Block>
        <div className="flex flex-col gap-5">
          <Field label="Role name">
            <input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value.slice(0, 30) })} placeholder="Helper" className={input} />
          </Field>
          <div>
            <p className="mb-2 text-[14px] font-semibold">Colour</p>
            <div className="flex flex-wrap gap-2.5">
              {COLOURS.map((c) => (
                <button key={c} type="button" onClick={() => setR({ ...r, color: c })} aria-label={`Colour ${c}`} aria-pressed={r.color === c} className="tap grid h-10 w-10 place-items-center rounded-xl text-white" style={{ backgroundColor: c }}>
                  {r.color === c && <Icon name="check" size={18} />}
                </button>
              ))}
              <label className="tap relative grid h-10 w-10 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-line" style={COLOURS.includes(r.color) ? undefined : { backgroundColor: r.color, color: "#fff" }}>
                <Icon name="edit" size={17} />
                <input type="color" value={r.color} onChange={(e) => setR({ ...r, color: e.target.value })} aria-label="Another colour" className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            </div>
            <p className="mt-3 flex items-center gap-2.5 rounded-xl bg-[rgb(247_248_252)] px-3 py-2.5 text-[15px]">
              <Face name="Ayla" size={34} />
              <span className="font-bold" style={{ color: r.color }}>
                Ayla
              </span>
              <span className="rounded-full px-2 py-0.5 text-[12px] font-bold text-white" style={{ backgroundColor: r.color }}>
                {r.name.trim() || "Role"}
              </span>
            </p>
          </div>
        </div>
      </Block>
      <Block title="Permissions">
        <Toggle title="Pin messages" note="Keep important messages at the top of a channel." on={r.can_pin} onClick={() => setR({ ...r, can_pin: !r.can_pin })} />
        <Toggle title="Moderate" note="Delete messages and mute members. The bot doesn’t mute moderators." on={r.can_moderate} onClick={() => setR({ ...r, can_moderate: !r.can_moderate })} />
      </Block>
      {!isNew && (
        <Block title="Members with this role" note="Press a person to give or take the role." aside={d.given.filter((g) => g.role_id === first.id).length}>
          <Search value={q} onChange={setQ} label="Search members" />
          <ul className="mt-2 max-h-[320px] overflow-y-auto">
            {people.map((a) => (
              <li key={a.id}>
                <label className="tap flex min-h-[50px] cursor-pointer items-center gap-3 rounded-xl px-2 text-[15.5px] hover:bg-soft">
                  <Face name={a.name} avatar={a.avatar} size={32} />
                  <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  <input type="checkbox" checked={has(a.id)} onChange={() => void call("role_give", { p_user: a.id, p_role: first.id, p_on: !has(a.id) }).then((e) => (e ? setErr(e) : d.load()))} className="h-5 w-5 accent-[rgb(var(--co))]" />
                </label>
              </li>
            ))}
            {people.length === 0 && <li className="px-2 py-4 text-[15px] text-mute">Nobody found.</li>}
          </ul>
        </Block>
      )}
      {!isNew && (
        <Block>
          <button type="button" onClick={() => setRemoving(true)} className={btn.bad}>
            <Icon name="trash" size={16} /> Remove this role
          </button>
        </Block>
      )}
      <SaveBar
        dirty={dirty}
        can={Boolean(r.name.trim())}
        onReset={() => setR(first)}
        onSave={async () => {
          const { data, error } = await createClient().rpc("role_save", args(r));
          setErr(error ? chatError(error.message) : null);
          if (error) return;
          await d.load();
          onMade(Number(data));
        }}
      />
      {removing && (
        <ConfirmModal
          title={`Remove “${first.name}”?`}
          text="Members keep their accounts. They only lose this role."
          confirm="Remove"
          busy={busy}
          busyLabel="Removing…"
          onCancel={() => setRemoving(false)}
          onConfirm={() => {
            setBusy(true);
            void call("role_delete", { p_id: first.id }).then(async (e) => {
              setBusy(false);
              setRemoving(false);
              if (e) return setErr(e);
              await d.load();
              onBack();
            });
          }}
        />
      )}
    </Page>
  );
}

export function Roles({ d }: { d: Dock }) {
  const [open, setOpen] = useState<number | "new" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (open) {
    const row: Draft | undefined = open === "new" ? { id: null, name: "", color: COLOURS[0], position: d.roles.length + 1, can_pin: false, can_moderate: false } : d.roles.find((r) => r.id === open);
    if (row) return <Editor key={JSON.stringify(row)} d={d} first={row} onBack={() => setOpen(null)} onMade={setOpen} />;
  }
  return (
    <Page
      title="Roles"
      lead="A role gives members a colour and, if you want, more to do. A member with two roles shows the first one."
      action={
        <button type="button" onClick={() => setOpen("new")} className={btn.main}>
          <Icon name="plus" size={16} /> New role
        </button>
      }
    >
      <Problem>{err}</Problem>
      {d.ready && d.roles.length === 0 ? (
        <Empty icon="users">No roles yet. Make one for the people who help you.</Empty>
      ) : (
        <ul>
          {d.roles.map((r, i) => {
            const n = d.given.filter((g) => g.role_id === r.id).length;
            return (
              <li key={r.id} className="flex items-center gap-1 border-t border-line first:border-0">
                <button type="button" onClick={() => setOpen(r.id)} className="tap flex min-h-[62px] min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-soft">
                  <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{r.name}</span>
                    <span className="block truncate text-[14px] text-mute">{power(r)}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[14.5px] tabular-nums text-mute" aria-label={n === 1 ? "1 member" : `${n} members`}>
                    {n} <Icon name="user" size={16} />
                  </span>
                  <Icon name="chevron" size={17} className="shrink-0 text-mute" />
                </button>
                {d.roles.length > 1 && (
                  <Arrows
                    name={r.name}
                    first={i === 0}
                    last={i === d.roles.length - 1}
                    onMove={(by) =>
                      void (async () => {
                        for (const x of moved(d.roles, r.id, by)) {
                          const e = await call("role_save", args(x));
                          if (e) {
                            setErr(e);
                            break;
                          }
                        }
                        await d.load();
                      })()
                    }
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
