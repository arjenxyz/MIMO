export const MODULES = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "reports", label: "Reports", icon: "flag" },
  { id: "users", label: "Users", icon: "users" },
  { id: "community", label: "Community", icon: "hash" },
  { id: "sections", label: "Menu sections", icon: "lock" },
  { id: "packs", label: "Packs", icon: "packs" },
  { id: "practice", label: "Practice", icon: "practice" },
  { id: "maintenance", label: "Maintenance", icon: "wrench" },
  { id: "production", label: "Content production", icon: "bolt" },
  { id: "days", label: "National days", icon: "flag" },
] as const;

export type ModuleId = (typeof MODULES)[number]["id"];

export function isModule(v: string): v is ModuleId {
  return MODULES.some((m) => m.id === v);
}
