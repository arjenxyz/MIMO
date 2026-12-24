"use client";

/**
 * Runs when someone comes back to the page after being away for a while, or when the connection is back.
 * A quick look at another tab asks nothing: live updates kept coming meanwhile. Gives back how to stop.
 */
export function onReturn(run: () => void, away = 30_000): () => void {
  let left = document.visibilityState === "hidden" ? Date.now() : null;
  const seen = () => {
    if (document.visibilityState === "hidden") {
      left = Date.now();
      return;
    }
    const long = left !== null && Date.now() - left >= away;
    left = null;
    if (long) run();
  };
  document.addEventListener("visibilitychange", seen);
  window.addEventListener("online", run);
  return () => {
    document.removeEventListener("visibilitychange", seen);
    window.removeEventListener("online", run);
  };
}
