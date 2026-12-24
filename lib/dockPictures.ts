/**
 * The pictures for the top of The Dock's channels. Only the names and the first colour are here: the drawings are in
 * dockScenes.ts and load when someone wants to see one. The first one is there from the start.
 */
export const DOCK_PICTURES = [
  { id: "hill", name: "Hill", top: "#1d55dc" },
  { id: "dock", name: "Pier", top: "#1d55dc" },
  { id: "beach", name: "Beach", top: "#1d55dc" },
  { id: "rain", name: "Rainy day", top: "#2b4590" },
  { id: "snow", name: "Snowy cabin", top: "#0b1650" },
  { id: "autumn", name: "Autumn park", top: "#2a55c4" },
  { id: "blossom", name: "Cherry tree", top: "#2d5fd8" },
  { id: "camp", name: "Campfire", top: "#0b1650" },
  { id: "city", name: "City at night", top: "#141a55" },
  { id: "space", name: "On the moon", top: "#0c0f38" },
  { id: "sea", name: "Under the sea", top: "#0d3f8f" },
  { id: "balloons", name: "Balloons", top: "#2f55cf" },
  { id: "train", name: "Train ride", top: "#1d55dc" },
  { id: "library", name: "Library", top: "#3a2347" },
  { id: "desert", name: "Desert", top: "#3b3aa6" },
  { id: "lights", name: "Northern lights", top: "#081244" },
  { id: "farm", name: "Farm", top: "#1d55dc" },
  { id: "castle", name: "Castle", top: "#2b2f9e" },
  { id: "lighthouse", name: "Lighthouse", top: "#2b2f9e" },
  { id: "garden", name: "Sunflowers", top: "#1d55dc" },
  { id: "waterfall", name: "Waterfall", top: "#1d55dc" },
  { id: "market", name: "Night market", top: "#0b1650" },
] as const;
export type DockPicture = (typeof DOCK_PICTURES)[number]["id"];
export const dockPicture = (id: string | null) => DOCK_PICTURES.find((p) => p.id === id) ?? DOCK_PICTURES[0];
