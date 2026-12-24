/** In a list a picture moves only while the mouse is on its row, so a phone or a slow computer has nothing to do. */
export function whileHovered(el: HTMLElement, run: (on: boolean) => void): () => void {
  const row = el.closest<HTMLElement>(".group") ?? el.closest<HTMLElement>("li, button") ?? el.parentElement!;
  const on = (e: PointerEvent) => e.pointerType === "mouse" && run(true);
  const off = () => run(false);
  row.addEventListener("pointerenter", on);
  row.addEventListener("pointerleave", off);
  return () => {
    run(false);
    row.removeEventListener("pointerenter", on);
    row.removeEventListener("pointerleave", off);
  };
}
