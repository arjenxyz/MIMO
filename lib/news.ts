/** Lines for the moving strip at the foot of Settings. Keep each line short. */
export type NewsItem = { text: string; href?: string; external?: boolean; icon?: "github" | "linkedin" | "globe" };

/** MIMO news, newest first. */
export const NEWS: NewsItem[] = [
  { text: "New: Taboo, a word game for teams in class", href: "/taboo" },
  { text: "The Packs page has a new look", href: "/packs" },
  { text: "All Oxford 3000 words, with Turkish meanings", href: "/packs" },
];

/** Arjen's own pages. They open in a new tab. */
export const ARJEN: NewsItem[] = [
  { text: "Arjen on GitHub", href: "https://github.com/arjenxyz", external: true, icon: "github" },
  { text: "Arjen on LinkedIn", href: "https://www.linkedin.com/in/arjendev", external: true, icon: "linkedin" },
  { text: "arjenofficial.com", href: "https://arjenofficial.com", external: true, icon: "globe" },
];
