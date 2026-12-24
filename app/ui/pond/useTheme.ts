"use client";

import { useMemo } from "react";
import { palTheme, type PalTheme } from "@/lib/palTheme";
import { istanbulDate } from "@/lib/specialDays";
import { useSpecialDay } from "../special/useSpecialDay";
import { useSky } from "./useSky";

/** The clothes and the pond of today. Null on ordinary days and until the page runs in the browser. */
export function useTheme(): PalTheme | null {
  const now = useSpecialDay();
  const ready = useSky() !== null;
  const day = now?.day ?? null;
  return useMemo(() => (ready ? palTheme(istanbulDate(), day) : null), [ready, day]);
}
