"use client";

import { isLoadError } from "@/lib/loadError";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLearner } from "@/lib/store/LearnerProvider";
import { whenSaved } from "@/lib/store/local";
import { supabase, type Maintenance } from "@/lib/store/remote";
import { MaintenanceBanner, MaintenanceScreen } from "./MaintenanceScreen";
import { UpdateModal } from "./UpdateModal";

/** The version this page was built from. A different one on the server means a new deploy. */
export const CLIENT_BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
/** The version number users see; goes up with every deploy (see next.config.mjs). */
export const CLIENT_NUMBER = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";

const CACHE_KEY = "mimo-maintenance";
const OFF: Maintenance = { on: false, message: null, since: null };
/** Pages anyone may still open during maintenance, so the developer can sign in. */
const OPEN_DURING_MAINTENANCE = [/^\/login/, /^\/auth\//, /^\/dev/];

type Ctx = {
  maintenance: Maintenance;
  /** Ask the server now. */
  check: () => Promise<void>;
  /** Show a change at once (the developer panel just made it). */
  setMaintenanceLocal: (m: Maintenance) => void;
  lastChecked: number | null;
};

const AppStatus = createContext<Ctx>({ maintenance: OFF, check: async () => {}, setMaintenanceLocal: () => {}, lastChecked: null });
export const useAppStatus = () => useContext(AppStatus);

function readCached(): Maintenance {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? { ...OFF, ...(JSON.parse(raw) as Maintenance) } : OFF;
  } catch {
    return OFF;
  }
}

export function AppGate({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const { authKnown, developer } = useLearner();
  const [maintenance, setMaintenance] = useState<Maintenance>(OFF);
  const [newBuild, setNewBuild] = useState<string | null>(null);
  const [newNumber, setNewNumber] = useState("");
  const [lastChecked, setLastChecked] = useState<number | null>(null);
  // Until we know who is signed in, wait a moment before showing maintenance, so the developer sees no flash.
  const [waited, setWaited] = useState(false);
  const inFlight = useRef(false);
  const lastAt = useRef(0);
  const appRef = useRef<HTMLDivElement>(null);

  const remember = useCallback((m: Maintenance) => {
    setMaintenance(m);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(m));
    } catch {
      /* private mode */
    }
  }, []);

  const check = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    lastAt.current = Date.now();
    try {
      const res = await fetch(`/api/status?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { build?: string; number?: string; maintenance?: Maintenance | null };
      if (data.build && data.build !== "dev" && CLIENT_BUILD !== "dev" && data.build !== CLIENT_BUILD) {
        setNewBuild(data.build);
        setNewNumber(data.number ?? "");
      }
      if (data.maintenance) remember(data.maintenance);
      setLastChecked(Date.now());
    } catch {
      // Offline: keep what we knew.
    } finally {
      inFlight.current = false;
    }
  }, [remember]);

  useEffect(() => {
    setMaintenance(readCached());
    const t = setTimeout(() => setWaited(true), 1200);
    return () => clearTimeout(t);
  }, []);

  // Live: the maintenance switch reaches every open page the moment it changes, no reload needed.
  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    const channel = sb
      .channel("mimo-maintenance")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_flags", filter: "key=eq.maintenance" }, (payload) => {
        const v = (payload.new as { value?: Partial<Maintenance> } | null)?.value;
        if (v) remember({ on: v.on === true, message: v.message ?? null, since: v.since ?? null });
      })
      .subscribe((status) => {
        // After a lost connection, catch up on anything missed. The first time, the page has just asked.
        if (status === "SUBSCRIBED" && Date.now() - lastAt.current > 10_000) void check();
      });
    return () => {
      void sb.removeChannel(channel);
    };
  }, [check, remember]);

  // The switch comes live, so this only looks for a new version, and is a backup: faster while the maintenance page is up.
  // Also on return after a while, when the connection is back, and after a failed chunk load.
  useEffect(() => {
    void check();
    const every = maintenance.on ? 15_000 : 5 * 60_000;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, every);
    const soon = () => {
      if (Date.now() - lastAt.current > (maintenance.on ? 5_000 : 60_000)) void check();
    };
    const onVisible = () => document.visibilityState === "visible" && soon();
    const onError = (e: ErrorEvent | PromiseRejectionEvent) => {
      const err = ("reason" in e ? e.reason : e.error) as Error | undefined;
      const msg = String(err?.message ?? ("reason" in e ? e.reason : e.message));
      if (isLoadError(msg, err?.stack)) void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", soon);
    const onOnline = () => void check();
    window.addEventListener("online", onOnline);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onError);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", soon);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onError);
    };
  }, [check, maintenance.on]);

  // Moving between pages is a cheap moment to look again.
  useEffect(() => {
    if (Date.now() - lastAt.current > 20_000) void check();
  }, [path, check]);

  // The developer can look at both screens without turning anything on: ?bakim-onizleme, ?guncelleme-onizleme.
  const [preview, setPreview] = useState<"maint" | "update" | null>(null);
  useEffect(() => {
    if (!developer) return setPreview(null);
    const q = new URLSearchParams(window.location.search);
    setPreview(q.has("bakim-onizleme") ? "maint" : q.has("guncelleme-onizleme") ? "update" : null);
  }, [developer, path]);
  const endPreview = useCallback(() => {
    setPreview(null);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const open = OPEN_DURING_MAINTENANCE.some((re) => re.test(path));
  const decided = authKnown || waited;
  const blockedByMaintenance = maintenance.on && !developer && !open && decided;
  // When maintenance ends, the page says so for a moment; with a new version waiting it reloads.
  const [ending, setEnding] = useState(false);
  const wasBlocked = useRef(false);
  const newBuildRef = useRef(newBuild);
  newBuildRef.current = newBuild;
  useEffect(() => {
    if (blockedByMaintenance) {
      wasBlocked.current = true;
      return;
    }
    if (!wasBlocked.current) return;
    wasBlocked.current = false;
    // Only when maintenance itself ended (not when the developer just signed in).
    if (!maintenance.on) setEnding(true);
  }, [blockedByMaintenance, maintenance.on]);
  useEffect(() => {
    if (!ending) return;
    const t = setTimeout(() => {
      if (newBuildRef.current) void whenSaved(5000).then(() => window.location.reload());
      else setEnding(false);
    }, 1800);
    return () => clearTimeout(t);
  }, [ending]);

  const showUpdate = Boolean(newBuild) && !blockedByMaintenance && !ending;
  // Maintenance covers the app rather than closing it, so a round in progress is
  // still there, exactly as it was, when maintenance ends.
  const covered = blockedByMaintenance || ending;

  // While the update window is up, nothing behind it can be reached.
  useEffect(() => {
    const el = appRef.current;
    if (!el) return;
    if (showUpdate || preview === "update" || covered) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  }, [showUpdate, preview, covered]);

  // inert stops clicks and focus, but not keyboard shortcuts that screens hang on
  // the window (1–4 to pick an answer). Keys are held back from the covered app.
  useEffect(() => {
    if (!(showUpdate || preview === "update" || covered)) return;
    const hold = (e: KeyboardEvent) => {
      const t = e.target as Node | null;
      if (!t || t === document.body || t === document.documentElement || appRef.current?.contains(t)) e.stopPropagation();
    };
    window.addEventListener("keydown", hold, true);
    return () => window.removeEventListener("keydown", hold, true);
  }, [showUpdate, preview, covered]);

  const ctx: Ctx = { maintenance, check, setMaintenanceLocal: remember, lastChecked };

  if (preview === "maint")
    return (
      <AppStatus.Provider value={ctx}>
        <MaintenanceScreen
          maintenance={maintenance.on ? maintenance : { on: true, message: "Önizleme: panelden yazdığın not burada görünür.", since: new Date().toISOString() }}
          onCheck={check}
          ended={false}
        />
        <button type="button" onClick={endPreview} className="press fixed bottom-[calc(env(safe-area-inset-bottom)+16px)] left-1/2 z-[110] -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-[14px] font-semibold text-paper shadow-lg">
          Önizlemeden çık
        </button>
      </AppStatus.Provider>
    );

  return (
    <AppStatus.Provider value={ctx}>
      {maintenance.on && developer && !covered && <MaintenanceBanner />}
      <div ref={appRef} hidden={covered || undefined} aria-hidden={showUpdate || preview === "update" || covered || undefined}>
        {/* A maintenance that is still being decided shows nothing for a moment rather than the app. */}
        {maintenance.on && !decided && !open ? null : children}
      </div>
      {covered && <MaintenanceScreen maintenance={maintenance} onCheck={check} ended={ending} />}
      {showUpdate && <UpdateModal from={CLIENT_NUMBER} to={newNumber} />}
      {!showUpdate && preview === "update" && <UpdateModal from={CLIENT_NUMBER} to={CLIENT_NUMBER ? String(Number(CLIENT_NUMBER) + 1) : ""} onPreviewDone={endPreview} />}
    </AppStatus.Provider>
  );
}
