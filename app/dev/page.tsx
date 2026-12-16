"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { useAppStatus } from "../ui/AppGate";

const KIND_TR: Record<string, string> = {
  word: "Kelime",
  det_read: "Okuma pasajı",
  det_listen: "Dinleme cümlesi",
  examples: "Örnek cümle",
};
const STATUS = [
  { id: "queued", label: "Sırada", cls: "bg-soft text-ink" },
  { id: "running", label: "Çalışıyor", cls: "bg-co/15 text-co" },
  { id: "done", label: "Bitti", cls: "bg-okbg text-ok" },
  { id: "review", label: "İnceleme", cls: "bg-warnbg text-warn" },
  { id: "failed", label: "Hata", cls: "bg-badbg text-bad" },
] as const;
const NOTE_TR: Record<string, string> = { "daily quota reached": "Günlük kota doldu" };
const DAILY_CALLS = 150;

function ago(iso: string | null) {
  if (!iso) return "hiç";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "az önce";
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} saat önce`;
  return `${Math.round(h / 24)} gün önce`;
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

function Panel({ title, children, aside, delay = 0 }: { title: string; children: React.ReactNode; aside?: React.ReactNode; delay?: number }) {
  return (
    <section className="rise card p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {aside && <span className="text-[13px] text-mute">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function Tile({ value, label, tone = "", delay }: { value: React.ReactNode; label: string; tone?: string; delay: number }) {
  return (
    <div className="rise card p-4" style={{ animationDelay: `${delay}ms` }}>
      <p className={`headword text-[32px] leading-none tabular-nums ${tone}`}>{value}</p>
      <p className="mt-1.5 text-[13px] text-mute">{label}</p>
    </div>
  );
}

/** Maintenance switch: on shows everyone else the maintenance page, with an optional note. */
function MaintenancePanel() {
  const { maintenance, setMaintenanceLocal, check } = useAppStatus();
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const on = maintenance.on;

  // The panel reads the switch straight from the database, not only the polled copy.
  useEffect(() => {
    remote.maintenanceState().then(setMaintenanceLocal).catch(() => {});
  }, [setMaintenanceLocal]);

  async function set(next: boolean) {
    setBusy(true);
    setErr(null);
    try {
      setMaintenanceLocal(await remote.setMaintenance(next, next ? note : undefined));
      setConfirming(false);
      setNote("");
      void check();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Değiştirilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`rise relative overflow-hidden rounded-3xl border p-5 ${on ? "border-warn/40 bg-warnbg" : "border-line bg-paper"}`} style={{ animationDelay: "30ms" }}>
      {on && <span className="drift pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-warn/20 blur-2xl" aria-hidden />}
      <div className="relative flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className={`inline-flex items-center gap-1.5 text-[14px] ${on ? "text-warn" : "text-mute"}`}>
            {on && <span className="pulse-dot h-2 w-2 rounded-full bg-warn" aria-hidden />}
            Bakım modu
          </p>
          <p className={`font-serif text-[26px] font-bold leading-tight ${on ? "text-warn" : ""}`}>{on ? "Açık" : "Kapalı"}</p>
          <p className="mt-1 text-[14px] text-mute">
            {on
              ? `Diğerleri bakım sayfasını görüyor${maintenance.since ? ` · ${clock(maintenance.since)}'den beri` : ""}. Sen siteyi kullanabilirsin.`
              : "Açınca senin dışında herkes bakım sayfasını görür; açık sayfalar en geç bir dakikada geçer."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Bakım modu"
          disabled={busy}
          onClick={() => (on ? void set(false) : setConfirming((c) => !c))}
          className={`tap relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${on ? "bg-warn" : "bg-line"}`}
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
        </button>
      </div>
      {on && maintenance.message && (
        <p className="relative mt-3 rounded-xl bg-paper/70 px-3 py-2 text-[14px]">
          <span className="text-mute">Not: </span>
          {maintenance.message}
        </p>
      )}
      {!on && confirming && (
        <div className="pop relative mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="label">Kullanıcılara not (isteğe bağlı)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 280))}
              rows={2}
              placeholder="Örneğin: Yeni paketler ekleniyor, 20 dakikaya döneriz."
              className="input min-h-[72px] resize-none py-3"
            />
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void set(true)} className="press btn flex-1 bg-warn text-paper hover:brightness-95">
              {busy ? "Açılıyor…" : "Bakımı başlat"}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="btn btn-ghost">
              Vazgeç
            </button>
          </div>
        </div>
      )}
      {err && <p className="relative mt-3 rounded-xl bg-badbg px-3 py-2 text-[14px] text-bad">{err}</p>}
      <div className="relative mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[14px] font-semibold">
        <Link href="/?bakim-onizleme" className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
          Bakım sayfasını önizle <Icon name="arrow" size={16} />
        </Link>
        <Link href="/?guncelleme-onizleme" className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
          Güncelleme penceresini önizle <Icon name="arrow" size={16} />
        </Link>
      </div>
    </section>
  );
}

export default function DevPage() {
  const { authKnown, user, developer } = useLearner();
  const [data, setData] = useState<remote.DevStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    try {
      setData(await remote.devStatus());
      setLoadedAt(new Date().toISOString());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Durum okunamadı.");
    }
  }, []);

  useEffect(() => {
    if (!developer) return;
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [developer, load]);

  if (!remote.hasBackend) return <p className="text-mute">Bu kurulumda sunucu yok.</p>;
  if (!authKnown) return <Loading />;
  if (!user || !developer)
    return (
      <div className="flex flex-col gap-4 pop">
        <h1 className="headword text-[34px]">Geliştirici paneli</h1>
        <p className="text-mute">Bu sayfa yalnızca geliştirici hesabıyla açılır.</p>
        {!user ? (
          <Link href="/login?next=/dev" className="btn btn-primary self-start">Giriş yap</Link>
        ) : (
          <Link href="/" className="btn btn-ghost self-start">Ana sayfa</Link>
        )}
      </div>
    );
  if (!data) return err ? <p className="text-bad">{err}</p> : <Loading />;

  async function togglePractice() {
    if (!data) return;
    setBusy(true);
    try {
      await remote.setPracticeOpen(!data.practice_open);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Değiştirilemedi.");
    } finally {
      setBusy(false);
    }
  }

  const days = data.det.by_day;
  const max = Math.max(1, ...days.map((d) => d.read + d.listen));
  const kinds = [...new Set(data.jobs.map((j) => j.kind))];
  const jobCount = (k: string, s: string) => data.jobs.find((j) => j.kind === k && j.status === s)?.n ?? 0;
  const lastRun = data.runs[0];
  const callsPct = Math.min(100, Math.round((data.calls_today / DAILY_CALLS) * 100));
  const levels = ["a1", "a2", "b1", "b2"].map((lv) => {
    const list = data.packs.filter((p) => p.id.startsWith(`ox3000-${lv}-`));
    return { lv: lv.toUpperCase(), packs: list.length, listed: list.reduce((n, p) => n + p.listed, 0), senses: list.reduce((n, p) => n + p.senses, 0) };
  });

  return (
    <div className="flex flex-col gap-4">
      <header className="rise flex items-end justify-between gap-3">
        <div>
          <p className="label">MIMO</p>
          <h1 className="headword text-[32px] leading-tight">Geliştirici paneli</h1>
        </div>
        <button type="button" onClick={() => void load()} className="tap btn btn-ghost min-h-[40px] px-3 text-[14px]" aria-label="Yenile">
          Yenile
        </button>
      </header>
      {loadedAt && <p className="-mt-2 text-[13px] text-mute">{clock(loadedAt)} itibarıyla · her dakika yenilenir</p>}
      {err && <p className="rounded-xl bg-badbg px-4 py-3 text-bad">{err}</p>}

      <section className={`rise relative overflow-hidden rounded-3xl p-5 ${data.practice_open ? "bg-okbg text-ok" : "bg-co text-white dark:text-paper"}`}>
        {!data.practice_open && <span className="drift pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-hl/30 blur-2xl" aria-hidden />}
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[14px]">Pratik bölümü</p>
            <p className="font-serif text-[26px] font-bold leading-tight">{data.practice_open ? "Herkese açık" : "Kapalı"}</p>
            <p className="mt-1 text-[14px]">{data.practice_open ? "Herkes pasajları görüyor." : "Yalnızca sen görüyorsun; diğerleri örnekleri deneyebilir."}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={data.practice_open}
            aria-label="Pratik herkese açık"
            disabled={busy}
            onClick={() => void togglePractice()}
            className={`tap relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${data.practice_open ? "bg-ok" : "bg-white/30"}`}
          >
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${data.practice_open ? "left-7" : "left-1"}`} />
          </button>
        </div>
        <Link href="/practice" className="relative mt-4 inline-flex items-center gap-1 text-[14px] font-semibold underline-offset-2 hover:underline">
          Pratiğe git <Icon name="arrow" size={16} />
        </Link>
      </section>

      <MaintenancePanel />

      <div className="grid grid-cols-2 gap-3">
        <Tile value={data.det.passages} label="okuma pasajı" delay={60} />
        <Tile value={data.det.sentences} label="dinleme cümlesi" delay={100} />
        <Tile value={data.det.today} label="bugün eklenen" tone={data.det.today ? "text-ok" : ""} delay={140} />
        <Tile value={ago(data.det.last_added)} label="son ekleme" delay={180} />
      </div>

      <Panel title="Son 14 gün" aside="eklenen pasaj ve cümle" delay={220}>
        <div className="flex h-32 items-end gap-1.5" role="img" aria-label={days.map((d) => `${d.day}: ${d.read} pasaj, ${d.listen} cümle`).join("; ")}>
          {days.map((d) => (
            <div key={d.day} className="flex h-full flex-1 flex-col justify-end">
              <span className="mb-1 text-center text-[11px] tabular-nums text-mute">{d.read + d.listen || ""}</span>
              <div className="w-full rounded-t-sm bg-hl" style={{ height: `${(d.listen / max) * 100}%` }} />
              <div className="w-full bg-co" style={{ height: `${(d.read / max) * 100}%`, borderRadius: d.listen ? 0 : "2px 2px 0 0" }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1.5">
          {days.map((d, i) => (
            <span key={d.day} className="flex-1 text-center text-[10px] text-mute">{i % 2 === 1 ? new Date(`${d.day}T12:00:00`).getDate() : ""}</span>
          ))}
        </div>
        <div className="mt-3 flex gap-4 text-[13px] text-mute">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-co" />Okuma</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-hl" />Dinleme</span>
        </div>
      </Panel>

      <Panel title="Yapay zekâ çalışmaları" aside={`son iş ${ago(data.last_work)}`} delay={260}>
        <div className="flex items-baseline justify-between text-[14px]">
          <span>Bugünkü model çağrısı</span>
          <span className="tabular-nums text-mute">{data.calls_today} / {DAILY_CALLS}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-soft">
          <div className={`h-full rounded-full ${callsPct >= 100 ? "bg-warn" : "bg-co"}`} style={{ width: `${callsPct}%` }} />
        </div>
        <p className="mt-2 text-[13px] text-mute">
          Bugün {data.runs_today} çalışma{lastRun ? ` · sonuncusu ${clock(lastRun.started_at)}` : ""}
        </p>
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
          {data.runs.slice(0, 6).map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-[14px]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${r.jobs_failed ? "bg-bad" : r.jobs_done ? "bg-ok" : "bg-line"}`} aria-hidden />
              <span className="w-12 shrink-0 tabular-nums">{clock(r.started_at)}</span>
              <span className="min-w-0 flex-1 truncate text-mute">
                {r.note ? NOTE_TR[r.note] ?? r.note : `${r.jobs_done} iş bitti${r.jobs_failed ? `, ${r.jobs_failed} hata` : ""}`}
              </span>
              <span className="shrink-0 tabular-nums text-mute">{r.model_calls} çağrı</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Üretim kuyruğu" delay={300}>
        <div className="flex flex-col gap-3">
          {kinds.map((k) => {
            const total = STATUS.reduce((n, s) => n + jobCount(k, s.id), 0);
            return (
              <div key={k}>
                <div className="flex items-baseline justify-between text-[14px]">
                  <span className="font-semibold">{KIND_TR[k] ?? k}</span>
                  <span className="tabular-nums text-mute">{total}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {STATUS.filter((s) => jobCount(k, s.id)).map((s) => (
                    <span key={s.id} className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${s.cls}`}>
                      {s.label} {jobCount(k, s.id)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
          {!kinds.length && <p className="text-[14px] text-mute">Kuyruk boş.</p>}
        </div>
      </Panel>

      {data.failures.length > 0 && (
        <Panel title="Son hatalar" aside={`${data.failures.length} kayıt`} delay={340}>
          <ul className="flex flex-col gap-2">
            {data.failures.map((f, i) => (
              <li key={`${f.kind}-${f.key}-${i}`} className="rounded-xl bg-badbg px-3 py-2 text-[13px] text-bad">
                <p className="font-semibold">
                  {KIND_TR[f.kind] ?? f.kind} · {f.key} · {f.attempts}. deneme · {ago(f.updated_at)}
                </p>
                <p className="mt-0.5 break-words">{f.error}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Son eklenenler" delay={380}>
        <ul className="flex flex-col gap-2">
          {data.det.recent.map((d) => (
            <li key={d.id} className="rounded-xl bg-soft px-3 py-2">
              <p className="text-[12px] text-mute">
                {d.kind === "read_complete" ? "Okuma" : "Dinleme"} · {d.set_date ?? "tarihsiz"}{d.topic ? ` · ${d.topic}` : ""}
              </p>
              {d.title && <p className="font-semibold">{d.title}</p>}
              <p className="line-clamp-2 text-[14px] text-ink/80">{d.body.replace(/\[\[([^:\]]+):\d+\]\]/g, "$1")}</p>
            </li>
          ))}
          {!data.det.recent.length && <p className="text-[14px] text-mute">Henüz yok.</p>}
        </ul>
      </Panel>

      <Panel title="Kelimeler ve paketler" aside={`${data.words.live} / ${data.words.listed} kelime yayında`} delay={420}>
        <div className="grid grid-cols-4 gap-2">
          {levels.map((l) => (
            <div key={l.lv} className="rounded-xl bg-soft px-2 py-2.5 text-center">
              <p className="font-bold">{l.lv}</p>
              <p className="text-[12px] text-mute">{l.packs} paket</p>
              <p className="text-[12px] tabular-nums text-mute">{l.listed} kelime</p>
              <p className="text-[12px] tabular-nums text-mute">{l.senses} anlam</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute">
          <span>Sıradaki kelime isteği: {data.words.requests}</span>
          <span>Son 7 gün hata bildirimi: {data.words.reports}</span>
        </div>
      </Panel>

      <Panel title="Kullanıcılar" aside="son 7 gün" delay={460}>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><p className="headword text-[26px] tabular-nums">{data.learners.accounts}</p><p className="text-[12px] text-mute">hesap</p></div>
          <div><p className="headword text-[26px] tabular-nums">{data.learners.active_7d}</p><p className="text-[12px] text-mute">aktif</p></div>
          <div><p className="headword text-[26px] tabular-nums">{data.learners.reviews_7d}</p><p className="text-[12px] text-mute">tekrar</p></div>
        </div>
      </Panel>
    </div>
  );
}
