import deckJson from "@/lib/content/taboo.json";
import { defaultSettings, TABOO_LEVELS, type TabooCard, type TabooSettings } from "@/lib/engine/taboo";

export const DECK = deckJson as TabooCard[];

/** Team colours: mid tones that read on light and dark paper. */
export const TEAM_COLORS = ["#d14b3c", "#2f6fd6", "#2e9a5c", "#c58f12", "#8a55c9", "#d9772b"];

export const DRAFT_NAME = "taboo";
/** Tied to the deck, so a game saved with another deck is not put back. */
export const DRAFT_KEY = `taboo-1:${DECK.length}`;

const SETTINGS_KEY = "mimo-taboo-settings";

/** The last settings used on this device, so the next class starts in one tap. */
export function readSettings(): TabooSettings {
  const d = defaultSettings();
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null") as Partial<TabooSettings> | null;
    if (!raw || typeof raw !== "object") return d;
    const teams = Array.isArray(raw.teams)
      ? raw.teams
          .filter((t) => t && typeof t.name === "string" && Number.isInteger(t.color))
          .slice(0, 6)
          .map((t) => ({ name: t.name.slice(0, 24), color: Math.abs(t.color) % TEAM_COLORS.length }))
      : d.teams;
    return {
      teams: teams.length >= 2 ? teams : d.teams,
      seconds: [45, 60, 90, 120].includes(raw.seconds as number) ? (raw.seconds as number) : d.seconds,
      rounds: [2, 3, 4, 5].includes(raw.rounds as number) ? (raw.rounds as number) : d.rounds,
      passes: raw.passes === null || [1, 3, 5].includes(raw.passes as number) ? (raw.passes as number | null) : d.passes,
      levels: Array.isArray(raw.levels) ? raw.levels.filter((l) => TABOO_LEVELS.includes(l)) : d.levels,
      packIds: Array.isArray(raw.packIds) ? raw.packIds.filter((p) => typeof p === "string") : null,
    };
  } catch {
    return d;
  }
}

export function saveSettings(s: TabooSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Blocked storage: the next game starts from the defaults.
  }
}

/** A team's name for the screen: what the class typed, or "Team 2". */
export const teamName = (s: TabooSettings, i: number) => s.teams[i]?.name.trim() || `Team ${i + 1}`;
