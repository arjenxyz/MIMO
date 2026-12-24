"use client";

import { useState } from "react";
import { CHANNELS } from "@/lib/announcements";
import type { ChatChannelRow, Role } from "@/lib/chat";
import { Icon } from "../../ui/Icon";
import { call, moved, type Dock } from "./data";
import { Arrows, Block, Field, Page, Problem, SaveBar, Toggle, btn, input } from "./parts";

const args = (c: ChatChannelRow) => ({ p_id: c.id, p_name: c.name, p_topic: c.topic, p_position: c.position, p_archived: c.archived, p_read_role: c.read_role, p_write_role: c.write_role });

function RoleSelect({ value, roles, onChange }: { value: number | null; roles: Role[]; onChange: (v: number | null) => void }) {
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} className={input}>
      <option value="">Every member</option>
      {roles.map((r) => (
        <option key={r.id} value={r.id}>
          Only {r.name}
        </option>
      ))}
    </select>
  );
}

function Editor({ d, first, onBack, onMade }: { d: Dock; first: ChatChannelRow; onBack: () => void; onMade: (id: string) => void }) {
  const isNew = !first.id;
  const [c, setC] = useState(first);
  const [err, setErr] = useState<string | null>(null);
  const dirty = (["name", "topic", "read_role", "write_role", "archived"] as const).some((k) => c[k] !== first[k]);
  const taken = isNew && d.channels.some((x) => x.id === c.name);
  return (
    <Page title={isNew ? "New channel" : `#${first.name}`} back={{ label: "Channels", onClick: onBack }}>
      <Problem>{err ?? (taken ? "There is a channel with this name already." : null)}</Problem>
      <Block>
        <div className="flex flex-col gap-4">
          <Field label="Channel name" note="Small letters, numbers and lines.">
            <span className="relative block">
              <Icon name="hash" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
              <input
                value={c.name}
                onChange={(e) => setC({ ...c, name: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+/, "").slice(0, 30) })}
                placeholder="book-club"
                className={`${input} pl-10`}
              />
            </span>
          </Field>
          <Field label="Topic" note="One short line at the top of the channel.">
            <input value={c.topic} onChange={(e) => setC({ ...c, topic: e.target.value.slice(0, 200) })} className={input} />
          </Field>
        </div>
      </Block>
      <Block title="Permissions" note="You can always read and write.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Who can read">
            <RoleSelect value={c.read_role} roles={d.roles} onChange={(v) => setC({ ...c, read_role: v })} />
          </Field>
          <Field label="Who can write">
            <RoleSelect value={c.write_role} roles={d.roles} onChange={(v) => setC({ ...c, write_role: v })} />
          </Field>
        </div>
      </Block>
      {!isNew && (
        <Block>
          <Toggle title="Archive this channel" note="Nobody sees it in the list. Its messages are kept, and you can bring it back." on={c.archived} onClick={() => setC({ ...c, archived: !c.archived })} />
        </Block>
      )}
      <SaveBar
        dirty={dirty}
        can={c.name.length >= 2 && !taken}
        onReset={() => setC(first)}
        onSave={async () => {
          const id = isNew ? c.name : c.id;
          const e = await call("channel_save", args({ ...c, id }));
          setErr(e);
          if (e) return;
          await d.load();
          onMade(id);
        }}
      />
    </Page>
  );
}

export function Channels({ d, edit }: { d: Dock; edit?: string | null }) {
  const [open, setOpen] = useState<string | null>(edit ?? null);
  const [err, setErr] = useState<string | null>(null);
  const shown = d.channels.filter((c) => !c.archived);
  const archived = d.channels.filter((c) => c.archived);
  const who = (id: number | null) => (id === null ? "every member" : `only ${d.roles.find((r) => r.id === id)?.name ?? "a removed role"}`);

  if (open && d.ready) {
    const row = open === "new" ? { id: "", name: "", topic: "", position: shown.length + 1, archived: false, read_role: null, write_role: null } : d.channels.find((c) => c.id === open);
    if (row) return <Editor key={JSON.stringify(row)} d={d} first={row} onBack={() => setOpen(null)} onMade={setOpen} />;
  }
  const row = (c: ChatChannelRow, i: number, list: ChatChannelRow[]) => (
    <li key={c.id} className="flex items-center gap-1 border-t border-line first:border-0">
      <button type="button" onClick={() => setOpen(c.id)} className="tap flex min-h-[62px] min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-soft">
        <Icon name={c.archived ? "eyeOff" : c.read_role !== null ? "lock" : "hash"} size={19} className="shrink-0 text-mute" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold">{c.name}</span>
          <span className="block truncate text-[14px] text-mute">
            {c.read_role === c.write_role ? `Read and write: ${who(c.read_role)}` : `Read: ${who(c.read_role)} · Write: ${who(c.write_role)}`}
          </span>
        </span>
        <Icon name="chevron" size={17} className="shrink-0 text-mute" />
      </button>
      {!c.archived && (
        <Arrows
          name={c.name}
          first={i === 0}
          last={i === list.length - 1}
          onMove={(by) =>
            void (async () => {
              for (const x of moved(list, c.id, by)) {
                const e = await call("channel_save", args(x));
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
  return (
    <Page
      title="Channels"
      lead="Press a channel to change it. The arrows change the order."
      action={
        <button type="button" onClick={() => setOpen("new")} className={btn.main}>
          <Icon name="plus" size={16} /> New channel
        </button>
      }
    >
      <Problem>{err}</Problem>
      <Block title="Chat channels" aside={d.ready ? shown.length : undefined}>
        <ul>{shown.map(row)}</ul>
      </Block>
      {archived.length > 0 && (
        <Block title="Archived" aside={archived.length}>
          <ul>{archived.map(row)}</ul>
        </Block>
      )}
      <Block title="News channels" note="These are part of MIMO. Only you and the bot write in them.">
        <ul className="flex flex-wrap gap-2">
          {CHANNELS.filter((c) => c.kind === "news").map((c) => (
            <li key={c.id} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-soft px-3 text-[14.5px] font-medium">
              <Icon name="hash" size={14} className="text-mute" /> {c.name}
            </li>
          ))}
        </ul>
      </Block>
    </Page>
  );
}
