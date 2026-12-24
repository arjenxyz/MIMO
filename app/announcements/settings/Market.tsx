"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { KINDS, SET, marketError, readMarket, type ItemKind, type Market, type MarketItem, type Thing } from "@/lib/market";
import { readDesign } from "@/lib/designFile";
import { SPEC, TYPES, checkDesign, type Design } from "@/lib/designSpec";
import { cardStyle } from "@/lib/marketArt";
import { createClient } from "@/lib/supabase/client";
import { ConfirmModal } from "../../ui/Modal";
import { Switch } from "../../ui/SettingsParts";
import type { Member } from "../Members";
import { Coin, ItemArt, SetArt } from "../Market";
import { Block, Field, Page, Problem, SaveBar, btn, input } from "./parts";

const YOU: Member = { key: "", name: "Mimo", pic: null, role: "verified", joined: null, online: true, you: false };
const num = (v: string) => (/^\d{1,6}$/.test(v) ? Number(v) : NaN);
const rpc = (fn: string, args: Record<string, unknown>): Promise<string | null> =>
  Promise.resolve(createClient().rpc(fn, args)).then(({ error }) => (error ? marketError(error.message) : null), () => marketError(undefined));

/** A new frame, card or banner with a picture from this device. */
function AddItem({ onDone, onClose }: { onDone: () => Promise<void>; onClose: () => void }) {
  const [kind, setKind] = useState<ItemKind>("frame");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("200");
  const [dark, setDark] = useState(false);
  const [file, setFile] = useState<(Design & { blob: File }) | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file]);

  async function pick(blob: File | undefined) {
    if (!blob) return;
    setErr(null);
    const d = await readDesign(blob);
    if (!d) return setErr("This picture can’t be opened.");
    setFile({ blob, ...d });
  }
  const notes = file ? checkDesign(kind, file) : [];
  const wrong = notes.find((n) => n.bad)?.en ?? null;
  const can = Boolean(file && !wrong && name.trim() && num(price) <= 100_000);

  async function save() {
    if (!file || !can || busy) return;
    setBusy(true);
    setErr(null);
    const slug = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20).replace(/-+$/, "");
    const id = [kind, slug, Math.random().toString(36).slice(2, 7)].filter(Boolean).join("-");
    const path = `${id}.${TYPES[file.blob.type]}`;
    const box = createClient().storage.from("market");
    const up = await box.upload(path, file.blob, { contentType: file.blob.type, cacheControl: "31536000" }).then((r) => r.error, () => true);
    const no = up ? "The picture wasn’t saved. Check your connection and try again." : await rpc("dock_item_save", { p_id: id, p_kind: kind, p_name: name.trim(), p_price: num(price), p_image: path, p_dark: dark, p_on_sale: true });
    if (no && !up) void box.remove([path]);
    if (!no) await onDone();
    setBusy(false);
    setErr(no);
  }

  return (
    <Block title="Add something new">
      <Problem>{err ?? wrong}</Problem>
      <div className="grid gap-5 sm:grid-cols-[1fr_220px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div role="radiogroup" aria-label="What is it?" className="grid grid-cols-3 gap-1 rounded-xl bg-soft p-1">
            {KINDS.map((k) => (
              <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)} className={`tap min-h-[40px] rounded-lg text-[14.5px] font-semibold ${kind === k.id ? "bg-paper shadow-sm" : "text-mute hover:text-ink"}`}>
                {k.one}
              </button>
            ))}
          </div>
          <Field label="Picture" note={`${SPEC[kind].w} × ${SPEC[kind].h} is the right size, 2 MB at most.`}>
            <input type="file" accept={Object.keys(TYPES).join(",")} onChange={(e) => void pick(e.target.files?.[0])} className="block w-full text-[14.5px] file:mr-3 file:min-h-[42px] file:cursor-pointer file:rounded-xl file:border-0 file:bg-soft file:px-4 file:font-semibold file:text-ink" />
          </Field>
          {!wrong && notes.length > 0 && <p className="text-[14px] text-mute">{notes[0].en}</p>}
          <Link href="/design" target="_blank" className="-mt-1 self-start text-[14.5px] font-semibold text-co underline underline-offset-2">
            Sizes, templates and rules for designers
          </Link>
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <Field label="Name">
              <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="Moon ring" className={input} />
            </Field>
            <Field label="Price in mimos">
              <input value={price} inputMode="numeric" onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 6))} className={input} />
            </Field>
          </div>
          {kind === "card" && (
            <div className="flex items-center justify-between gap-4">
              <span>
                <span className="block text-[15px] font-semibold">Dark picture</span>
                <span className="block text-[14px] text-mute">The words on it are white.</span>
              </span>
              <Switch on={dark} label="Dark picture" onClick={() => setDark(!dark)} />
            </div>
          )}
        </div>
        <div>
          <p className="mb-1.5 text-[14px] font-semibold">How it looks</p>
          <div className="grid h-[160px] place-items-center overflow-hidden rounded-2xl bg-co/[0.09]">
            {!file ? (
              <span className="px-4 text-center text-[14px] text-mute">Choose a picture</span>
            ) : kind === "frame" ? (
              <span className="relative block h-[92px] w-[92px]">
                <span className="grid h-full w-full place-items-center rounded-full bg-hl font-serif text-[40px] font-bold text-[#15171e]">M</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={file.url} alt="" className="absolute left-1/2 top-1/2 h-[120px] w-[120px] max-w-none -translate-x-1/2 -translate-y-1/2" />
              </span>
            ) : kind === "banner" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file.url} alt="" className="h-[82px] w-full object-cover" />
            ) : (
              <span className="block h-[140px] w-[112px] rounded-xl p-3" style={cardStyle("", file.url, dark) ?? undefined}>
                <span className="block text-[17px] font-bold">Mimo</span>
                <span className="block text-[12px] text-mute">Verified member</span>
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-5 flex gap-2">
        <button type="button" disabled={!can || busy} onClick={() => void save()} className={btn.main}>
          {busy ? "Saving…" : "Put it in the Market"}
        </button>
        <button type="button" disabled={busy} onClick={onClose} className={btn.soft}>
          Cancel
        </button>
      </div>
    </Block>
  );
}

function ItemRow({ item, reload, onDrop }: { item: Thing; reload: () => Promise<void>; onDrop?: () => void }) {
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(String(item.price));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = name.trim() !== item.name || price !== String(item.price);
  const ok = Boolean(name.trim()) && num(price) <= 100_000;
  async function save(onSale: boolean) {
    if (!ok || busy) return;
    setBusy(true);
    const no = await rpc("dock_item_save", { p_id: item.id, p_kind: item.kind, p_name: name.trim(), p_price: num(price), p_image: item.kind === "set" ? null : item.image, p_dark: item.kind !== "set" && item.dark, p_on_sale: onSale });
    if (!no) await reload();
    setErr(no);
    setBusy(false);
  }
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="block h-[72px] w-[92px] shrink-0 overflow-hidden rounded-xl">
          <span className={`block origin-top-left ${item.kind === "set" ? "h-[248px] w-[317px] scale-[0.291]" : item.kind === "banner" ? "h-[144px] w-[184px] scale-50" : "h-[136px] w-[174px] scale-[0.53]"}`}>
            {item.kind === "set" ? <SetArt set={item} me={YOU} /> : <ItemArt item={item} me={YOU} />}
          </span>
        </span>
        <div className="grid min-w-[180px] flex-1 grid-cols-[1fr_92px] gap-2">
          <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} aria-label={`Name of ${item.name}`} className={input} />
          <input value={price} inputMode="numeric" onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 6))} aria-label={`Price of ${item.name}`} className={`${input} tabular-nums`} />
        </div>
        <div className="flex w-full items-center gap-2.5 sm:w-auto">
          <span className="text-[13.5px] text-mute">{item.on_sale ? "On sale" : "Off sale"}</span>
          <Switch on={item.on_sale} label={`${item.name} is on sale`} onClick={() => void save(!item.on_sale)} disabled={busy || !ok} />
          {dirty && (
            <button type="button" disabled={!ok || busy} onClick={() => void save(item.on_sale)} className={`${btn.main} ml-auto`}>
              Save
            </button>
          )}
          {!dirty && onDrop && item.kind !== "set" && item.image && !item.sold && (
            <button type="button" onClick={onDrop} className={`${btn.bad} ml-auto`}>
              Delete
            </button>
          )}
        </div>
      </div>
      <p className="mt-1.5 text-[13.5px] text-mute">{item.sold ? `${item.sold} ${item.sold === 1 ? "member has" : "members have"} it` : "Nobody has it yet"}</p>
      <Problem>{err}</Problem>
    </li>
  );
}

/** The Market from the developer's side: what is sold, for how much, and how members earn mimos. */
export function MarketSettings() {
  const [m, setM] = useState<Market | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [going, setGoing] = useState<MarketItem | null>(null);
  const [per, setPer] = useState<string | null>(null);
  const [cap, setCap] = useState<string | null>(null);
  const load = useCallback(async () => {
    const next = await createClient()
      .rpc("dock_market")
      .then(({ data, error }) => (error ? null : readMarket(data)), () => null);
    if (next) setM(next);
    setErr(next ? null : "The Market can’t be loaded right now.");
  }, []);
  useEffect(() => void load(), [load]);
  const [p, c] = [per ?? String(m?.per ?? ""), cap ?? String(m?.cap ?? "")];
  return (
    <Page
      title="Market"
      lead="Members earn mimos by writing, and get frames, cards and banners with them."
      action={
        !adding && (
          <button type="button" onClick={() => setAdding(true)} className={btn.main}>
            Add something
          </button>
        )
      }
    >
      <Problem>{err}</Problem>
      {adding && (
        <AddItem
          onClose={() => setAdding(false)}
          onDone={async () => {
            await load();
            setAdding(false);
          }}
        />
      )}
      {m && (
        <>
          <Block title="Earning mimos" note="A message counts when it has real words, is not the same as the one before and comes at least 20 seconds later.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Mimos for one message" note="0 to 100">
                <input value={p} inputMode="numeric" onChange={(e) => setPer(e.target.value.replace(/\D/g, "").slice(0, 3))} className={input} />
              </Field>
              <Field label="Most mimos in one day" note={num(p) > 0 && num(c) >= 0 ? `About ${Math.ceil(num(c) / num(p))} messages. A new day begins at midnight in Türkiye.` : "0 to 10,000"}>
                <input value={c} inputMode="numeric" onChange={(e) => setCap(e.target.value.replace(/\D/g, "").slice(0, 5))} className={input} />
              </Field>
            </div>
          </Block>
          {m.sets.length > 0 && (
            <Block title={SET.many} note="Members get all three pieces together. The pieces are in the lists below too, off sale." aside={m.sets.length}>
              <ul className="divide-y divide-line">
                {m.sets.map((s) => (
                  <ItemRow key={`${s.id}.${s.name}.${s.price}`} item={s} reload={load} />
                ))}
              </ul>
            </Block>
          )}
          {KINDS.map((k) => {
            const items = m.items.filter((i) => i.kind === k.id);
            return (
              <Block key={k.id} title={k.many} aside={items.length}>
                <ul className="divide-y divide-line">
                  {items.map((i) => (
                    <ItemRow key={`${i.id}.${i.name}.${i.price}`} item={i} reload={load} onDrop={() => setGoing(i)} />
                  ))}
                </ul>
              </Block>
            );
          })}
          <p className="flex items-center gap-1.5 text-[13.5px] text-mute">
            <Coin size={15} /> What a member already has always stays theirs.
          </p>
        </>
      )}
      <SaveBar
        dirty={m !== null && (p !== String(m.per) || c !== String(m.cap))}
        can={num(p) <= 100 && num(c) <= 10_000}
        onReset={() => {
          setPer(null);
          setCap(null);
        }}
        onSave={async () => {
          const no = await rpc("dock_money_save", { p_per: num(p), p_cap: num(c) });
          if (!no) {
            await load();
            setPer(null);
            setCap(null);
          }
          setErr(no);
        }}
      />
      {going && (
        <ConfirmModal
          title={`Delete “${going.name}”?`}
          text="It leaves the Market, and its picture is deleted."
          confirm="Delete"
          onCancel={() => setGoing(null)}
          onConfirm={() => {
            const i = going;
            setGoing(null);
            void rpc("dock_item_drop", { p_id: i.id }).then((no) => {
              setErr(no);
              if (!no && i.image) void createClient().storage.from("market").remove([i.image]);
              if (!no) void load();
            });
          }}
        />
      )}
    </Page>
  );
}
