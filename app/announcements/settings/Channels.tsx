"use client";

import { useState } from "react";
import { CHANNELS } from "@/lib/announcements";
import type { ChatChannelRow, Role } from "@/lib/chat";
import { SLOW, channelSlug, copyName, groupChannels, layoutOf, placeChannel, stepCategory, stepChannel, type Category, type Group } from "@/lib/dock";
import { WATCH_CHANNEL } from "@/lib/watch";
import { Icon } from "../../ui/Icon";
import { call, type Dock } from "./data";
import { CategoryModal, DeleteModal, NewChannelModal, type Going } from "./dialogs";
import { Arrows, Block, Empty, Field, Page, Problem, SaveBar, Toggle, btn, input } from "./parts";

/** Two channels MIMO itself needs. They can be archived, not deleted. */
export const FIXED = ["general", WATCH_CHANNEL];

function RoleSelect({ value, roles, onChange, dev }: { value: number | null | "dev"; roles: Role[]; onChange: (v: number | null | "dev") => void; dev?: boolean }) {
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value === "dev" ? "dev" : e.target.value ? Number(e.target.value) : null)} className={input}>
      <option value="">Every member</option>
      {roles.map((r) => (
        <option key={r.id} value={r.id}>
          Only {r.name}
        </option>
      ))}
      {dev && <option value="dev">Only you (read-only)</option>}
    </select>
  );
}

const KEYS = ["name", "topic", "category_id", "read_role", "write_role", "slow", "read_only", "archived"] as const;

function Editor({ d, first, onBack, onDelete, onCopied }: { d: Dock; first: ChatChannelRow; onBack: () => void; onDelete: () => void; onCopied: (id: string) => void }) {
  const [c, setC] = useState(first);
  const [err, setErr] = useState<string | null>(null);
  const changed = KEYS.filter((k) => c[k] !== first[k]);
  const lobby = first.id === WATCH_CHANNEL;
  return (
    <Page title={`#${first.name}`} back={{ label: "Channels", onClick: onBack }}>
      <Problem>{err}</Problem>
      <Block>
        <div className="flex flex-col gap-4">
          <Field label="Channel name">
            <span className="relative block">
              <Icon name="hash" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
              <input value={c.name} onChange={(e) => setC({ ...c, name: channelSlug(e.target.value) })} autoComplete="off" className={`${input} pl-10`} />
            </span>
          </Field>
          <Field label="Topic" note="One short line at the top of the channel.">
            <input value={c.topic} onChange={(e) => setC({ ...c, topic: e.target.value.slice(0, 200) })} className={input} />
          </Field>
          {!lobby && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <select value={c.category_id ?? ""} onChange={(e) => setC({ ...c, category_id: e.target.value ? Number(e.target.value) : null })} className={input}>
                  <option value="">No category</option>
                  {d.categories.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Slow mode" note="How long a member waits before the next message.">
                <select value={c.slow} onChange={(e) => setC({ ...c, slow: Number(e.target.value) })} className={input}>
                  {SLOW.map(([s, label]) => (
                    <option key={s} value={s}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
        </div>
      </Block>
      <Block title="Permissions" note="You can always read and write.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Who can read">
            <RoleSelect value={c.read_role} roles={d.roles} onChange={(v) => setC({ ...c, read_role: v === "dev" ? null : v })} />
          </Field>
          {!lobby && (
            <Field label="Who can write">
              <RoleSelect dev value={c.read_only ? "dev" : c.write_role} roles={d.roles} onChange={(v) => setC({ ...c, read_only: v === "dev", write_role: v === "dev" ? null : v })} />
            </Field>
          )}
        </div>
      </Block>
      <Block>
        <Toggle title="Archive this channel" note={lobby ? "Turns all watch rooms off. You can bring them back." : "Nobody sees it in the list. Its messages are kept, and you can bring it back."} on={c.archived} onClick={() => setC({ ...c, archived: !c.archived })} />
      </Block>
      {!lobby && (
        <Block>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={changed.length > 0}
              onClick={() => {
                const id = copyName(first.id, d.channels.map((x) => x.id));
                const { topic, category_id, read_role, write_role, slow, read_only } = first;
                void call("channel_edit", { p: { new: true, id, name: id, topic, category_id, read_role, write_role, slow, read_only } }).then(async (e) => {
                  setErr(e);
                  if (e) return;
                  await d.load();
                  onCopied(id);
                });
              }}
              className={btn.soft}
            >
              <Icon name="copy" size={16} /> Make a copy
            </button>
            {!FIXED.includes(first.id) && (
              <button type="button" onClick={onDelete} className={btn.bad}>
                <Icon name="trash" size={16} /> Delete channel
              </button>
            )}
          </div>
          {FIXED.includes(first.id) && <p className="mt-2 text-[14px] text-mute">MIMO needs this channel, so you can’t delete it. You can archive it.</p>}
        </Block>
      )}
      <SaveBar
        dirty={changed.length > 0}
        can={c.name.length >= 2}
        onReset={() => setC(first)}
        onSave={async () => {
          const e = await call("channel_edit", { p: { id: c.id, ...Object.fromEntries(changed.map((k) => [k, c[k]])) } });
          setErr(e);
          if (!e) await d.load();
        }}
      />
    </Page>
  );
}

export function Channels({ d, edit }: { d: Dock; edit?: string | null }) {
  const [open, setOpen] = useState<string | null>(edit ?? null);
  const [err, setErr] = useState<string | null>(null);
  const [making, setMaking] = useState<{ category: number | null } | null>(null);
  const [naming, setNaming] = useState<{ category: Category | null } | null>(null);
  const [going, setGoing] = useState<Going | null>(null);
  // The new order is on the screen at once; the database follows.
  const [draft, setDraft] = useState<Group<ChatChannelRow>[] | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ g: number; i: number } | null>(null);
  const live = d.channels.filter((c) => !c.archived && c.id !== WATCH_CHANNEL);
  const groups = draft ?? groupChannels(live, d.categories);
  const lobby = d.channels.find((c) => c.id === WATCH_CHANNEL && !c.archived);
  const archived = d.channels.filter((c) => c.archived);
  const who = (id: number | null) => (id === null ? "Every member" : `Only ${d.roles.find((r) => r.id === id)?.name ?? "a removed role"}`);
  const about = (c: ChatChannelRow) =>
    [who(c.read_role), c.read_only ? "read-only" : c.write_role !== c.read_role ? `${who(c.write_role).toLowerCase()} can write` : "", c.slow ? `slow mode ${SLOW.find(([s]) => s === c.slow)?.[1] ?? `${c.slow} s`}` : ""].filter(Boolean).join(" · ");
  const save = (next: Group<ChatChannelRow>[]) => {
    if (next === groups) return;
    setDraft(next);
    void call("dock_layout_save", { p: layoutOf(next) }).then(async (e) => {
      setErr(e);
      await d.load();
      setDraft(null);
    });
  };
  const drop = () => {
    if (drag && over) save(placeChannel(groups, drag, over.g, over.i));
    setDrag(null);
    setOver(null);
  };

  const windows = (
    <>
      {making && (
        <NewChannelModal
          categories={d.categories}
          roles={d.roles}
          taken={d.channels.map((c) => c.id)}
          category={making.category}
          onClose={() => setMaking(null)}
          onMade={(id) => {
            setMaking(null);
            void d.load().then(() => setOpen(id));
          }}
        />
      )}
      {naming && (
        <CategoryModal
          category={naming.category}
          onClose={() => setNaming(null)}
          onDone={() => {
            setNaming(null);
            void d.load();
          }}
        />
      )}
      {going && (
        <DeleteModal
          what={going}
          onClose={() => setGoing(null)}
          onDone={() => {
            setGoing(null);
            setOpen(null);
            void d.load();
          }}
        />
      )}
    </>
  );

  const shown = open ? d.channels.find((c) => c.id === open) : undefined;
  if (shown)
    return (
      <>
        <Editor key={JSON.stringify(shown)} d={d} first={shown} onBack={() => setOpen(null)} onCopied={setOpen} onDelete={() => setGoing({ kind: "channel", id: shown.id, name: shown.name })} />
        {windows}
      </>
    );

  const line = <li key="line" aria-hidden="true" className="mx-2 h-[3px] rounded-full bg-co" />;
  const row = (c: ChatChannelRow, at?: { g: number; i: number }) => (
    <li
      key={c.id}
      draggable={Boolean(at)}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", c.name);
        setDrag(c.id);
      }}
      onDragEnd={() => {
        setDrag(null);
        setOver(null);
      }}
      onDragOver={(e) => {
        if (!drag || !at) return;
        e.preventDefault();
        e.stopPropagation();
        const b = e.currentTarget.getBoundingClientRect();
        const i = at.i + (e.clientY > b.top + b.height / 2 ? 1 : 0);
        if (over?.g !== at.g || over.i !== i) setOver({ g: at.g, i });
      }}
      className={`flex items-center gap-1 rounded-xl hover:bg-soft ${at ? "md:cursor-grab" : ""} ${drag === c.id ? "opacity-40" : ""}`}
    >
      <button type="button" onClick={() => setOpen(c.id)} className="tap flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-1.5 text-left">
        <Icon name={c.archived ? "eyeOff" : c.read_role !== null ? "lock" : c.read_only ? "megaphone" : "hash"} size={19} className="shrink-0 text-mute" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold leading-snug">{c.name}</span>
          <span className="line-clamp-2 text-[14px] leading-snug text-mute">{about(c)}</span>
        </span>
        <Icon name="edit" size={16} className="shrink-0 text-mute" />
      </button>
      {at && <Arrows name={c.name} first={at.g === 0 && at.i === 0} last={at.g === groups.length - 1 && at.i === groups[at.g].channels.length - 1} onMove={(by) => save(stepChannel(groups, c.id, by as 1 | -1))} />}
    </li>
  );
  const small = "tap grid h-11 w-9 shrink-0 place-items-center rounded-lg text-mute hover:bg-soft hover:text-ink";
  return (
    <Page
      title="Channels"
      lead={
        <>
          Press a channel to change it. <span className="hidden md:inline">Drag it, or use the arrows, to move it.</span>
          <span className="md:hidden">The arrows move it.</span>
        </>
      }
      action={
        <div className="flex gap-2">
          <button type="button" onClick={() => setNaming({ category: null })} className={btn.soft}>
            New category
          </button>
          <button type="button" onClick={() => setMaking({ category: d.categories[0]?.id ?? null })} className={btn.main}>
            <Icon name="plus" size={16} /> New channel
          </button>
        </div>
      }
    >
      <Problem>{err}</Problem>
      {d.ready && live.length === 0 && d.categories.length === 0 && <Empty icon="hash">No channels yet. Make the first one.</Empty>}
      {groups.map(
        (g, gi) =>
          (g.cat || g.channels.length > 0 || drag) && (
            <section
              key={g.cat?.id ?? "loose"}
              aria-label={g.cat?.name ?? "No category"}
              onDragOver={(e) => {
                if (!drag) return;
                e.preventDefault();
                // Over the heading or the empty part: the end of this category.
                if (over?.g !== gi) setOver({ g: gi, i: g.channels.length });
              }}
              onDrop={(e) => {
                e.preventDefault();
                drop();
              }}
              className="border-t border-line py-4 first:border-0 first:pt-0"
            >
              <div className="flex flex-wrap items-center">
                <h3 className="min-w-0 flex-1 truncate max-sm:basis-full px-2 text-[14px] font-bold uppercase tracking-[0.05em]">{g.cat?.name ?? <span className="text-mute">No category</span>}</h3>
                {g.cat && (
                  <>
                    <button type="button" onClick={() => setMaking({ category: g.cat!.id })} aria-label={`Make a channel in ${g.cat.name}`} title="Make a channel here" className={small}>
                      <Icon name="plus" size={17} />
                    </button>
                    <button type="button" onClick={() => setNaming({ category: g.cat })} aria-label={`Change the name of ${g.cat.name}`} title="Change the name" className={small}>
                      <Icon name="edit" size={16} />
                    </button>
                    <button type="button" onClick={() => setGoing({ kind: "category", id: g.cat!.id, name: g.cat!.name })} aria-label={`Delete the category ${g.cat.name}`} title="Delete the category" className={`${small} hover:!text-bad`}>
                      <Icon name="trash" size={16} />
                    </button>
                    <Arrows name={`the category ${g.cat.name}`} first={gi === 1} last={gi === groups.length - 1} onMove={(by) => save(stepCategory(groups, g.cat!.id, by as 1 | -1))} />
                  </>
                )}
              </div>
              <ul className="mt-1">
                {g.channels.flatMap((c, i) => [over?.g === gi && over.i === i ? line : null, row(c, { g: gi, i })])}
                {over?.g === gi && over.i === g.channels.length && line}
                {g.channels.length === 0 && over?.g !== gi && <li className="px-2 py-2 text-[14.5px] text-mute">{g.cat ? "Empty. Members don’t see it yet." : "Drop it here."}</li>}
              </ul>
            </section>
          ),
      )}
      {lobby && (
        <Block title="Watch rooms" note="The rooms members make stand under this channel.">
          <ul>{row(lobby)}</ul>
        </Block>
      )}
      {archived.length > 0 && (
        <Block title="Archived" aside={archived.length}>
          <ul>{archived.map((c) => row(c))}</ul>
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
      {windows}
    </Page>
  );
}
