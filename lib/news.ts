/** Links for the moving strip at the foot of Settings. Keep each line short. */
export type NewsItem = { text: string; href?: string; external?: boolean; icon?: "github" | "linkedin" | "globe" };

/** Arjen's own pages. They open in a new tab. */
export const ARJEN: NewsItem[] = [
  { text: "Arjen on GitHub", href: "https://github.com/arjenxyz", external: true, icon: "github" },
  { text: "Arjen on LinkedIn", href: "https://www.linkedin.com/in/arjendev", external: true, icon: "linkedin" },
  { text: "arjenofficial.com", href: "https://arjenofficial.com", external: true, icon: "globe" },
];
