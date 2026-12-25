"use client";

import Link from "next/link";
import { useEffect } from "react";
import { isLoadError } from "@/lib/loadError";
import { BUOY } from "@/lib/pondSpots";
import { PondPage } from "./ui/pond/PondPage";

/** What a page shows when it breaks or when a part of it can't be loaded. The menus around it stay. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const lost = isLoadError(`${error.name} ${error.message}`, error.stack) || /Failed to fetch|Load failed|NetworkError/i.test(error.message);
  useEffect(() => {
    // React keeps these errors to itself. Told to the window, they reach the error log and the check for a new version.
    window.dispatchEvent(new ErrorEvent("error", { message: error.message, error }));
  }, [error]);
  return (
    <PondPage title={lost ? "The page didn’t load" : "Something broke"} note={lost ? "Check your connection, then try again." : "It is our mistake, not yours."} spot={BUOY} max={680}>
      <p className="max-w-[460px] text-[17px] leading-relaxed text-mute">Your words and answers are safe.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary press min-h-[54px] px-7" onClick={() => (lost ? window.location.reload() : reset())}>
          Try again
        </button>
        <Link href="/" className="btn btn-ghost press min-h-[54px]">
          Back to Today
        </Link>
      </div>
    </PondPage>
  );
}
