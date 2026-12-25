/** The small window that stays on top of everything (Chrome and Edge on a computer). Other browsers don't have it. */
type Pip = { window: Window | null; requestWindow: (o: { width: number; height: number }) => Promise<Window> };
const pip = () => (typeof window === "undefined" ? undefined : (window as Window & { documentPictureInPicture?: Pip }).documentPictureInPicture);

export const canMini = () => Boolean(pip());
export const miniOpen = () => Boolean(pip()?.window);

/** Opens it, black and empty. Only works right after a click. `onClose`: closed by the member or by us. */
export async function openMini(title: string, onClose: () => void): Promise<Window> {
  const w = await pip()!.requestWindow({ width: 480, height: 270 });
  // A new window is "about:blank" and tells YouTube nothing about where its player is. Opened again from
  // here, its document has this page's own address, as YouTube asks for.
  w.document.open();
  w.document.write('<!doctype html><html lang="en" style="height:100%"><head><meta charset="utf-8"></head><body style="margin:0;height:100%;overflow:hidden;background:#000"></body></html>');
  w.document.close();
  w.document.title = title;
  w.addEventListener("pagehide", onClose, { once: true });
  return w;
}
