"use client";

import { useEffect } from "react";

/** Sends errors on this screen to #system-logs: a few per page load, each one once. */
export function useErrorReporting() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const sent = new Set<string>();
    const send = (message: string, where?: string) => {
      const key = message.slice(0, 200);
      if (!message || sent.has(key) || sent.size >= 5) return;
      // Noise from browser add-ons and lost connections tells the developer nothing.
      if (/ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:|Load failed|Failed to fetch|NetworkError/i.test(message + (where ?? ""))) return;
      sent.add(key);
      void fetch("/api/log", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, where: where?.slice(0, 600), page: location.pathname }),
        keepalive: true,
      }).catch(() => {});
    };
    const onError = (e: ErrorEvent) => send(e.message || "Error", e.error instanceof Error ? e.error.stack : `${e.filename}:${e.lineno}`);
    const onReject = (e: PromiseRejectionEvent) => {
      const r = e.reason;
      send(r instanceof Error ? r.message : String(r ?? "Unhandled promise"), r instanceof Error ? r.stack : undefined);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onReject);
    };
  }, []);
}
