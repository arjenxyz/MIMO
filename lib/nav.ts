import type { IconName } from "@/app/ui/Icon";
import type { SectionKey } from "@/lib/locks";

/**
 * The main menu, for the computer sidebar and the phone menu.
 * To add a page, add one line to a group (or a new group). Nothing else needs to change.
 */
export type NavItem = {
  href: string;
  label: string;
  /** A few words under the name, when the name alone does not say what is there. */
  note?: string;
  icon: IconName;
  /** A section that the developer can lock; the menu then shows a lock. */
  key?: SectionKey;
  /** Its name for the page tours: nav-… in the sidebar, menu-… in the phone menu. Defaults to key. */
  tour?: string;
  /** Show a dot while something here is new. */
  dot?: "announcements";
};

export type NavGroup = {
  /** Kept on the device to remember a closed group, so never change it once live. */
  id: string;
  label: string;
  items: NavItem[];
  /** false: not in the phone menu (the phone has the item in its top bar). */
  phone?: boolean;
};

export const NAV: NavGroup[] = [
  {
    id: "news",
    label: "Meet",
    items: [{ href: "/announcements", label: "The Dock", note: "Chat and news", icon: "dock", tour: "announcements", dot: "announcements" }],
  },
  {
    id: "learn",
    label: "Learn",
    items: [
      { href: "/", label: "Today", icon: "today", key: "today" },
      { href: "/packs", label: "Packs", icon: "packs", key: "packs" },
      { href: "/practice", label: "Practice", icon: "practice", key: "practice" },
      { href: "/progress", label: "Progress", icon: "progress", key: "progress" },
    ],
  },
  {
    id: "play",
    label: "Play",
    items: [
      { href: "/taboo", label: "Taboo", icon: "cards", key: "taboo" },
      { href: "/live", label: "Live game", icon: "users", tour: "live" },
      { href: "/speaking", label: "Speaking exam", icon: "mic" },
    ],
  },
  {
    id: "lookup",
    label: "Look up",
    phone: false,
    items: [{ href: "/search", label: "Dictionary", icon: "search", key: "search" }],
  },
];

/** Small links at the bottom of the sidebar. */
export const NAV_FOOT: NavItem[] = [
  { href: "/rehber", label: "How it works", icon: "help" },
  { href: "/about", label: "About", icon: "info" },
];

/** Is this menu item the page we are on? */
export function navActive(path: string, href: string) {
  // A word's own page belongs to the dictionary.
  if (href === "/search" && path.startsWith("/w/")) return true;
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/") || path.startsWith(href + "?");
}
