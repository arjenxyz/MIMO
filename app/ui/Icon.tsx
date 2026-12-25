export type IconName = Name;
type Name =
  | "today" | "packs" | "practice" | "progress" | "search" | "sound" | "close" | "plus"
  | "check" | "arrow" | "back" | "download" | "upload" | "link" | "trash" | "flag" | "info" | "settings" | "user" | "bolt"
  | "lock" | "eye" | "eyeOff" | "grid" | "wrench" | "refresh" | "users" | "edit" | "cards" | "pause" | "play" | "chevron" | "menu" | "help" | "mic" | "soundOff" | "megaphone" | "dock" | "hash" | "send" | "reply" | "thread" | "pin" | "smile" | "poll" | "bell" | "copy" | "timer" | "next" | "stop" | "mini" | "external" | "exit"
  | "moon"
  | "bellOff" | "more" | "block" | "headphones" | "micOff" | "sidebar" | "userPlus" | "palette" | "store";

const paths: Record<Name, string> = {
  store: "M4 10v9.5h16V10M9.5 19.5V14h5v5.5M3 8.5 5 4h14l2 4.5a2.6 2.6 0 0 1-4.5 1.3 2.8 2.8 0 0 1-4.5 0 2.8 2.8 0 0 1-4.5 0A2.6 2.6 0 0 1 3 8.5Z",
  sidebar: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM9.5 4v16M13 10l2 2-2 2",
  today: "M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
  packs: "M4 7.5 12 4l8 3.5-8 3.5-8-3.5ZM4 12l8 3.5 8-3.5M4 16.5 12 20l8-3.5",
  practice: "M5 19h14M7 15l9.5-9.5a2.1 2.1 0 0 1 3 3L10 18H7v-3Z",
  progress: "M5 20V10M12 20V4M19 20v-7",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4",
  sound: "M4 9v6h4l5 4V5L8 9H4ZM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12",
  close: "M6 6l12 12M18 6 6 18",
  pause: "M9 5v14M15 5v14",
  play: "M8 5.5v13l10.5-6.5L8 5.5Z",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5 10 17 19 7",
  arrow: "M5 12h14M13 6l6 6-6 6",
  chevron: "M9.5 6l6 6-6 6",
  menu: "M4 7.5c3.5-.6 11-.9 16 0M4 12.2c4-.5 9.5-.4 13 0M4 16.8c3-.4 11-.6 16 .1",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.8v.4M12 17v.3",
  back: "M19 12H5M11 6l-6 6 6 6",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  upload: "M12 20V9M7 14l5-5 5 5M5 4h14",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  flag: "M6 21V4M6 4h11l-2 4 2 4H6",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 7.5v.5",
  settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  userPlus: "M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2.5 20.5a7.5 7.5 0 0 1 15 0M19 8v6M16 11h6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
  bolt: "M13 3 5 14h6l-1 7 8-11h-6l1-7Z",
  lock: "M6 11h12v9H6v-9ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z",
  eyeOff: "M4 4l16 16M10 5.7A9 9 0 0 1 12 5.5C18 5.5 21.5 12 21.5 12a16 16 0 0 1-2.9 3.6M6.3 7.4A15 15 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4-.9M10 10.2a2.5 2.5 0 0 0 3.6 3.5",
  grid: "M4 4h7v7H4V4ZM13 4h7v7h-7V4ZM4 13h7v7H4v-7ZM13 13h7v7h-7v-7Z",
  wrench: "M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2ZM16 4l4 4",
  palette: "M12 3a9 9 0 1 0 0 18c1.6 0 2.2-1.2 1.6-2.4-.7-1.5.2-2.6 1.8-2.6H18a3 3 0 0 0 3-3c0-5.6-4-10-9-10ZM7.5 12h.01M10 7.8h.01M15 8h.01",
  refresh: "M20 11a8 8 0 0 0-14.6-4.5M4 4v3h3M4 13a8 8 0 0 0 14.6 4.5M20 20v-3h-3",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6",
  edit: "M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4",
  soundOff: "M4 9v6h4l5 4V5L8 9H4ZM17 9.5l5 5M22 9.5l-5 5",
  dock: "M3 7h18v4H3ZM6 11v5M12 11v5M18 11v5M3 19.5c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0",
  megaphone: "M4 10v4a1 1 0 0 0 1 1h2l6 4V5L7 9H5a1 1 0 0 0-1 1ZM16.5 8.5a5 5 0 0 1 0 7M8 15l1 4.5",
  hash: "M9 4 7 20M17 4l-2 16M4.5 9h16M3.5 15h16",
  send: "M4 12 20 4l-6 16-3-7-7-1Z",
  headphones: "M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2v-3ZM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2v-3Z",
  micOff: "M9 6.5a3 3 0 0 1 6 0V12a3 3 0 0 1-.4 1.5M9 9.5V12a3 3 0 0 0 4.6 2.5M5.5 11.5a6.5 6.5 0 0 0 10.4 5.2M18.5 11.5a6.5 6.5 0 0 1-.7 3M12 18v3M4 4l16 16",
  mic: "M12 3.5a3 3 0 0 0-3 3V12a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3",
  reply: "M10 7 5 12l5 5M5 12h9a5 5 0 0 1 5 5v1",
  thread: "M4 5.5A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5v6a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3h0A1.5 1.5 0 0 1 4 11.5v-6ZM19 9.5v6a1.5 1.5 0 0 1-1.5 1.5h-.5v3l-3.5-3H10",
  pin: "M9 4h6l-1 6 3.5 3.5h-11L10 10 9 4ZM12 13.5V20",
  smile: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM8.5 14a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01",
  poll: "M6 20V11M12 20V4M18 20v-6",
  bell: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15L6 16.5ZM10 20.5a2.2 2.2 0 0 0 4 0",
  next: "M6.5 6v12l9-6-9-6ZM18 6v12",
  stop: "M7 7h10v10H7V7Z",
  mini: "M10 18.5H5.5A1.5 1.5 0 0 1 4 17V7a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 7v3.5M13.5 14h6.5v4.5h-6.5V14Z",
  external: "M13.5 5H19v5.5M19 5l-8 8M10.5 6H6v12h12v-4.5",
  exit: "M14 5H6v14h8M10.5 12H20M16.5 8.5 20 12l-3.5 3.5",
  timer: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4l2.5 2M9.5 2.5h5",
  copy: "M9.5 8h8A1.5 1.5 0 0 1 19 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 8 18.5v-9A1.5 1.5 0 0 1 9.5 8ZM5 15.5v-10A1.5 1.5 0 0 1 6.5 4H15",
  moon: "M20 14.2A8 8 0 1 1 9.8 4a6.3 6.3 0 0 0 10.2 10.2Z",
  bellOff: "M8.5 6.2A6 6 0 0 1 18 11v4M6 11v5.5L4.5 18H17M10 20.5a2.2 2.2 0 0 0 4 0M4 4l16 16",
  more: "M6 12h.01M12 12h.01M18 12h.01",
  block: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM6 6l12 12",
  cards: "M8 6.5V5a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 20 5v12a1.5 1.5 0 0 1-1.5 1.5H17M5.5 6.5h9A1.5 1.5 0 0 1 16 8v11.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 4 19.5V8a1.5 1.5 0 0 1 1.5-1.5ZM7.5 11h5M7.5 14.5h3",
};

export function Icon({ name, size = 22, className = "" }: { name: Name; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={paths[name]} />
    </svg>
  );
}
