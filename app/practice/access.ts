"use client";

import { useEffect, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as remote from "@/lib/store/remote";

export type Access = "checking" | "open" | "developer" | "locked";

/**
 * Practice is closed until the developer opens it. The server enforces this
 * too (passages are not readable while closed); this only picks the screen.
 */
export function usePracticeAccess() {
  const { authKnown, developer } = useLearner();
  const [progress, setProgress] = useState<remote.PracticeProgress | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    remote.practiceProgress().then(setProgress).catch(() => setFailed(true));
  }, []);

  let access: Access = "checking";
  if (progress?.open) access = "open";
  else if (developer) access = "developer";
  else if (progress || failed) access = authKnown || !remote.hasBackend ? "locked" : "checking";
  return { access, progress, loaded: progress !== null || failed };
}
