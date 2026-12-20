"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";
import * as admin from "@/lib/admin";
import { parseSectionLocks, type SectionLocks } from "@/lib/locks";
import { Icon } from "../ui/Icon";
import { Mark } from "../ui/Mark";
import { Loading } from "../ui/Loading";
import { useAppStatus } from "../ui/AppGate";
import { ArjenHubDeveloperSignIn } from "./ArjenHubDeveloperSignIn";
import { MODULES, isModule, type ModuleId } from "./modules";
import { ErrorNote, clock, useMinuteTick } from "./ui";
import { Overview } from "./modules/Overview";
import { Users } from "./modules/Users";
import { Sections } from "./modules/Sections";
import { Packs } from "./modules/Packs";
import { Practice } from "./modules/Practice";
import { Maintenance } from "./modules/Maintenance";
import { SpecialDays } from "./modules/SpecialDays";
import { Production } from "./modules/Production";
import { Reports } from "./modules/Reports";
import { Community } from "./modules/Community";
import type { FeedbackItem } from "@/lib/feedback";
import { KIND_LABEL } from "@/lib/feedback";

const ROW = 46; // height of one module row in the sidebar, gap included

function readHash(): ModuleId {
  if (typeof window === "undefined") return "overview";
  const h = window.location.hash.replace(/^#/, "");
  return isModule(h) ? h : "overview";
}

export default function DevPage() {
  const { authKnown, user, developer } = useLearner();

  if (!remote.hasBackend)
    return (
      <Centered>
        <p className="text-mute">This copy of MIMO has no server.</p>
      </Centered>
    );
  if (!authKnown)
    return (
      <Centered>
        <Loading />
      </Centered>
    );
  if (!user || !developer)
    return (
      <Centered>
        <ArjenHubDeveloperSignIn />
      </Centered>
    );
  return <Console email={user.email ?? null} />;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-[100dvh] w-full max-w-[560px] flex-col justify-center px-5 py-10">{children}</div>;
}

function Console({ email }: { email: string | null }) {
  useMinuteTick();
  const { maintenance } = useAppStatus();
  const [active, setActive] = useState<ModuleId>("overview");
  const [status, setStatus] = useState<remote.DevStatus | null>(null);
  const [users, setUsers] = useState<admin.AdminUser[] | null>(null);
  const [packs, setPacks] = useState<admin.AdminPack[] | null>(null);
  const [locks, setLocks] = useState<SectionLocks>({});
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [reports, setReports] = useState<FeedbackItem[] | null>(null);
  const [reportsErr, setReportsErr] = useState<string | null>(null);
  const [toast, setToast] = useState<FeedbackItem | null>(null);
  const [notify, setNotify] = useState<NotificationPermission | "unsupported">("unsupported");

  // The module lives in the address (#users), so a reload or the back button keeps it.
  useEffect(() => {
    setActive(readHash());
    const onHash = () => setActive(readHash());
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
    };
  }, []);

  const go = useCallback((m: ModuleId) => {
    if (m !== readHash()) window.history.pushState(null, "", `#${m}`);
    setActive(m);
    window.scrollTo({ top: 0 });
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      setStatus(await remote.devStatus());
      setLoadedAt(new Date().toISOString());
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not read the status.");
    }
  }, []);
  const loadUsers = useCallback(
    () =>
      admin
        .users()
        .then(setUsers)
        .catch((e) => setErr(e instanceof Error ? e.message : "Could not read accounts.")),
    [],
  );
  const loadPacks = useCallback(
    () =>
      admin
        .packs()
        .then(setPacks)
        .catch((e) => setErr(e instanceof Error ? e.message : "Could not read packs.")),
    [],
  );
  const loadLocks = useCallback(async () => {
    const sb = remote.supabase();
    if (!sb) return;
    const { data } = await sb.from("app_flags").select("value").eq("key", "module_locks").maybeSingle();
    setLocks(parseSectionLocks(data?.value));
  }, []);

  const loadReports = useCallback(
    () =>
      admin
        .feedback()
        .then((r) => {
          setReports(r ?? []);
          setReportsErr(null);
          return r ?? [];
        })
        .catch((e) => {
          setReportsErr(e instanceof Error ? e.message : "Could not read reports.");
          return null;
        }),
    [],
  );

  const loadAll = useCallback(async () => {
    setSpinning(true);
    await Promise.all([loadStatus(), loadUsers(), loadPacks(), loadLocks(), loadReports()]);
    setSpinning(false);
  }, [loadStatus, loadUsers, loadPacks, loadLocks, loadReports]);

  useEffect(() => {
    setNotify(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);

  // New reports arrive over Realtime. The table's select policy lets only a developer receive them.
  useEffect(() => {
    const sb = remote.supabase();
    if (!sb) return;
    const channel = sb
      .channel("dev-feedback")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "feedback" }, async (payload) => {
        const fresh = await loadReports();
        const id = (payload.new as { id?: number } | null)?.id;
        const item = fresh?.find((f) => f.id === id) ?? (payload.new as FeedbackItem);
        setToast(item);
        if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.visibilityState !== "visible") {
          const n = new Notification(`New ${KIND_LABEL[item.kind]?.toLowerCase() ?? "report"} on MIMO`, {
            body: item.message.slice(0, 140),
            tag: `mimo-feedback-${item.id}`,
          });
          n.onclick = () => {
            window.focus();
            window.location.hash = "reports";
          };
        }
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [loadReports]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  async function askNotify() {
    if (typeof Notification === "undefined") return;
    setNotify(await Notification.requestPermission());
  }

  useEffect(() => {
    void loadAll();
    const t = setInterval(() => void loadStatus(), 60_000);
    return () => clearInterval(t);
  }, [loadAll, loadStatus]);

  async function signOut() {
    await remote.supabase()?.auth.signOut();
    window.location.assign("/");
  }

  const index = MODULES.findIndex((m) => m.id === active);
  const lockedCount = Object.keys(locks).length;
  const badge = (id: ModuleId): string | null => {
    if (id === "reports") {
      const n = reports?.filter((f) => f.status === "new").length ?? 0;
      return n ? `${n} new` : null;
    }
    if (id === "users") return users ? String(users.length) : null;
    if (id === "packs") return packs ? String(packs.length) : null;
    if (id === "sections") return lockedCount ? `${lockedCount} locked` : null;
    if (id === "maintenance") return maintenance.on ? "On" : null;
    return null;
  };
  const go2 = (e: React.MouseEvent, m: ModuleId) => {
    e.preventDefault();
    go(m);
  };

  return (
    <div className="min-h-[100dvh] md:flex">
      <aside className="sticky top-0 hidden h-[100dvh] w-[248px] shrink-0 flex-col border-r border-line px-4 py-6 md:flex">
        <Link href="/" className="tap flex items-center gap-2.5 px-2" aria-label="Back to MIMO">
          <Mark size={30} />
          <span className="min-w-0">
            <span className="block font-serif text-[19px] font-bold leading-none">MIMO</span>
            <span className="block text-[12px] text-mute">Developer panel</span>
          </span>
        </Link>
        <nav aria-label="Panel modules" className="relative mt-7">
          <span
            aria-hidden
            className="dev-pill absolute left-0 right-0 top-0 rounded-xl bg-soft"
            style={{ height: ROW - 4, transform: `translateY(${Math.max(0, index) * ROW}px)` }}
          />
          <ul className="relative flex flex-col gap-1">
            {MODULES.map((m) => {
              const on = m.id === active;
              const b = badge(m.id);
              return (
                <li key={m.id}>
                  <a
                    href={`#${m.id}`}
                    onClick={(e) => go2(e, m.id)}
                    aria-current={on ? "page" : undefined}
                    className={`tap flex items-center gap-3 rounded-xl px-3 text-[15px] transition-colors ${on ? "font-semibold text-ink" : "text-mute hover:text-ink"}`}
                    style={{ height: ROW - 4 }}
                  >
                    <Icon name={m.icon} size={19} />
                    <span className="flex-1 truncate">{m.label}</span>
                    {b && (
                      <span
                        className={`rounded-md px-1.5 text-[12px] tabular-nums ${m.id === "reports" ? "bg-co text-white" : m.id === "maintenance" || m.id === "sections" ? "bg-warnbg text-warn" : "text-mute"}`}
                      >
                        {b}
                      </span>
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t border-line pt-4">
          <p className="truncate px-3 text-[13px]" title={email ?? undefined}>
            {email}
          </p>
          <p className="px-3 text-[12px] text-mute">Signed in with ArjenHub</p>
          <Link href="/" className="tap mt-2 flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-[14px] text-mute hover:bg-soft hover:text-ink">
            <Icon name="back" size={17} /> Back to MIMO
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="tap flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-left text-[14px] text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="user" size={17} /> Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur md:hidden">
          <div className="flex items-center justify-between gap-3 px-4 pt-3">
            <Link href="/" className="tap flex items-center gap-2" aria-label="Back to MIMO">
              <Mark size={26} />
              <span className="font-serif text-[17px] font-bold">Developer</span>
            </Link>
            <button type="button" onClick={() => void signOut()} className="tap min-h-[40px] px-2 text-[14px] text-mute">
              Sign out
            </button>
          </div>
          <nav aria-label="Panel modules" className="flex gap-1.5 overflow-x-auto px-4 pb-3 pt-2 [scrollbar-width:none]">
            {MODULES.map((m) => {
              const on = m.id === active;
              return (
                <a
                  key={m.id}
                  href={`#${m.id}`}
                  onClick={(e) => go2(e, m.id)}
                  aria-current={on ? "page" : undefined}
                  className={`tap inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium transition-colors ${
                    on ? "bg-ink text-paper" : "bg-soft text-ink"
                  }`}
                >
                  <Icon name={m.icon} size={16} />
                  {m.label}
                  {m.id === "reports" && badge("reports") && (
                    <span className={`rounded-full px-1.5 text-[11.5px] tabular-nums ${on ? "bg-paper text-ink" : "bg-co text-white"}`}>
                      {badge("reports")?.replace(" new", "")}
                    </span>
                  )}
                </a>
              );
            })}
          </nav>
        </div>

        <main className="mx-auto w-full max-w-[880px] px-4 pb-20 pt-5 md:px-10 md:pt-10">
          <div className="mb-4 flex items-center justify-end gap-3 text-[13px] text-mute">
            {loadedAt && <span>Updated {clock(loadedAt)}</span>}
            <button
              type="button"
              onClick={() => void loadAll()}
              className="tap inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 font-medium hover:bg-soft hover:text-ink"
              aria-label="Refresh everything"
            >
              <Icon name="refresh" size={16} className={spinning ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
          <div className="mb-4 empty:hidden">
            <ErrorNote>{err}</ErrorNote>
          </div>
          <div key={active} className="dev-module">
            {active === "reports" ? (
              <Reports
                items={reports}
                error={reportsErr}
                onChange={(f) => setReports((rs) => rs?.map((r) => (r.id === f.id ? f : r)) ?? rs)}
                notify={notify}
                onNotify={() => void askNotify()}
              />
            ) : active === "community" ? (
              <Community />
            ) : active === "users" ? (
              <Users users={users} reload={() => void loadUsers()} />
            ) : active === "sections" ? (
              <Sections locks={locks} onChange={setLocks} />
            ) : active === "packs" ? (
              <Packs packs={packs} setPacks={setPacks} reload={() => void loadStatus()} />
            ) : active === "maintenance" ? (
              <Maintenance />
            ) : active === "days" ? (
              <SpecialDays />
            ) : !status ? (
              <Loading />
            ) : active === "practice" ? (
              <Practice status={status} reload={loadStatus} />
            ) : active === "production" ? (
              <Production status={status} />
            ) : (
              <Overview status={status} users={users} packs={packs} locks={locks} maintenanceOn={maintenance.on} go={go} />
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className="pop fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-[440px] items-start gap-3 rounded-2xl border border-line bg-paper p-4 shadow-lg md:left-auto md:right-6"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-co text-white">
            <Icon name="flag" size={17} />
          </span>
          <button
            type="button"
            className="min-w-0 flex-1 text-left"
            onClick={() => {
              setToast(null);
              go("reports");
            }}
          >
            <span className="block text-[14px] font-semibold">New {KIND_LABEL[toast.kind]?.toLowerCase() ?? "report"}</span>
            <span className="line-clamp-2 block text-[13.5px] text-mute">{toast.message}</span>
          </button>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setToast(null)}
            className="tap -m-1 grid h-8 w-8 place-items-center text-mute hover:text-ink"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
