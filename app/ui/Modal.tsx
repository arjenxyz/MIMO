"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

/** Open modals, newest last, so Esc and the back button close only the top one. */
const stack: string[] = [];

/**
 * A closed window's history step waits a moment before it is taken back, so a window that opens
 * right after (a menu choice that asks a question) can take that step over instead.
 */
let handOff: { id: string; timer: ReturnType<typeof setTimeout> } | null = null;

/** True while any modal from this file is open (pages use it to leave their own keys alone). */
export function anyModalOpen() {
  return stack.length > 0;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * The one window MIMO uses for questions, menus and lists: a sheet from the bottom on a phone,
 * a drawn card in the middle (or the top corner) on a bigger screen. The page behind goes dim.
 * Esc, the phone's back button and a tap outside close it, unless `dismissible` is false.
 */
export function Modal({
  onClose,
  children,
  label,
  labelledBy,
  describedBy,
  role = "dialog",
  place = "center",
  width = 460,
  dismissible = true,
  backCloses = true,
  initialFocus,
  className = "",
}: {
  onClose: () => void;
  children: React.ReactNode;
  label?: string;
  labelledBy?: string;
  describedBy?: string;
  role?: "dialog" | "alertdialog";
  /** "corner" sits under the top-right button on a big screen (for menus). */
  place?: "center" | "corner";
  width?: number;
  dismissible?: boolean;
  /** Off when an answer in the window moves to another page, so the history isn't changed twice. */
  backCloses?: boolean;
  initialFocus?: React.RefObject<HTMLElement>;
  className?: string;
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const [mounted, setMounted] = useState(false);
  // With the phone keyboard open the window stays in the part of the screen that can still be seen.
  const [view, setView] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => setView(vv.height < window.innerHeight - 40 ? { top: vv.offsetTop, height: vv.height } : null);
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, []);

  useEffect(() => {
    setMounted(true);
    stack.push(id);
    const before = document.activeElement as HTMLElement | null;
    const body = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // The phone's back button closes the window instead of leaving the page.
    let pushed = false;
    let popped = false;
    if (dismissible && backCloses) {
      if (handOff && history.state?.mimoModal === handOff.id) {
        clearTimeout(handOff.timer);
        history.replaceState({ ...history.state, mimoModal: id }, "");
      } else history.pushState({ mimoModal: id }, "");
      handOff = null;
      pushed = true;
    }
    const onPop = () => {
      if (!pushed || popped || history.state?.mimoModal === id) return;
      popped = true;
      close.current();
    };
    window.addEventListener("popstate", onPop);

    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== id) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (dismissible) close.current();
      } else if (e.key === "Tab" && panel.current) {
        const all = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (!all.length) return;
        const first = all[0];
        const last = all[all.length - 1];
        if (e.shiftKey && (document.activeElement === first || !panel.current.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !panel.current.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);

    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("popstate", onPop);
      const at = stack.indexOf(id);
      if (at >= 0) stack.splice(at, 1);
      if (!stack.length) document.body.style.overflow = body;
      if (pushed && !popped && history.state?.mimoModal === id) {
        const timer = setTimeout(() => {
          if (handOff?.id === id && history.state?.mimoModal === id) history.back();
          if (handOff?.id === id) handOff = null;
        }, 0);
        handOff = { id, timer };
      }
      before?.focus?.();
    };
    // Set up once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mounted) return;
    // The window itself takes the focus (no ring on a row), unless a safe button is named; Tab goes on from there.
    const first = initialFocus?.current ?? panel.current;
    first?.focus({ preventScroll: true });
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  if (!mounted) return null;
  return createPortal(
    <div
      style={view ?? undefined}
      className={`fixed inset-x-0 top-0 z-[70] flex h-[100dvh] items-center justify-center p-4 ${
        place === "corner" ? "sm:items-start sm:justify-end sm:px-6 sm:pt-[70px]" : "sm:p-6"
      }`}
    >
      <div className="modal-fade absolute inset-0 bg-ink/40 backdrop-blur-[3px]" aria-hidden="true" onClick={dismissible ? onClose : undefined} />
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        style={{ ["--modal-w" as string]: `${width}px` }}
        className={`modal-panel relative flex max-h-full w-full max-w-[min(var(--modal-w),100%)] flex-col overflow-hidden rounded-[24px] border-2 border-ink bg-paper shadow-[4px_5px_0_0_rgb(var(--ink)/0.9)] outline-none sm:max-h-[86dvh] sm:rounded-[26px] sm:shadow-[5px_6px_0_0_rgb(var(--ink)/0.9)] ${
          place === "corner" ? "modal-corner" : ""
        }`}
      >
        <div className={`overflow-y-auto px-5 pb-5 pt-5 sm:px-6 sm:pb-6 ${className}`}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** A title row with an optional close button, for windows that show more than a question. */
export function ModalHead({ id, title, onClose, note }: { id: string; title: React.ReactNode; onClose?: () => void; note?: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="flex items-start gap-3">
        <h2 id={id} className="headword min-w-0 flex-1 text-[26px] leading-tight">
          {title}
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap -mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute hover:bg-soft hover:text-ink"
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
      {note && <p className="mt-1 text-[14px] leading-snug text-mute">{note}</p>}
    </div>
  );
}

/**
 * Ask before something that can't be taken back: a short title, one sentence, two clear buttons.
 * The safe answer gets the focus, so Enter never does the risky thing by mistake.
 */
export function ConfirmModal({
  title,
  text,
  icon,
  tone = "danger",
  confirm,
  cancel = "Cancel",
  busy = false,
  busyLabel,
  onConfirm,
  onCancel,
  backCloses,
}: {
  title: string;
  text: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "danger" | "plain";
  confirm: string;
  cancel?: string;
  busy?: boolean;
  busyLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  backCloses?: boolean;
}) {
  const base = useId();
  const safe = useRef<HTMLButtonElement>(null);
  return (
    <Modal
      role="alertdialog"
      labelledBy={`${base}-t`}
      describedBy={`${base}-d`}
      onClose={busy ? () => {} : onCancel}
      initialFocus={safe}
      width={420}
      backCloses={backCloses}
      className="text-center sm:text-left"
    >
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:gap-4">
        <span
          className={`grid h-14 w-14 shrink-0 -rotate-3 place-items-center rounded-2xl border-2 border-ink ${tone === "danger" ? "bg-badbg text-bad" : "bg-hl text-ink"}`}
          aria-hidden="true"
        >
          {icon ?? <Icon name={tone === "danger" ? "flag" : "info"} size={24} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`${base}-t`} className="headword text-[25px] leading-tight">
            {title}
          </h2>
          <p id={`${base}-d`} className="mt-1.5 text-[16px] leading-relaxed text-mute">
            {text}
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
        <button ref={safe} type="button" disabled={busy} onClick={onCancel} className="btn btn-primary press min-h-[52px] flex-1 text-[16px]">
          {cancel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`btn press min-h-[52px] flex-1 border-2 text-[16px] font-semibold ${
            tone === "danger" ? "border-bad text-bad hover:bg-badbg" : "border-ink text-ink hover:bg-soft"
          }`}
        >
          {busy ? (busyLabel ?? "One moment…") : confirm}
        </button>
      </div>
    </Modal>
  );
}

/** One row of a menu in a Modal: an icon in a small drawn box, a label, and an optional note. */
export function MenuRow({
  icon,
  label,
  note,
  onClick,
  disabled,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  note?: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`tap group flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left hover:bg-soft disabled:opacity-50 ${danger ? "text-bad" : "text-ink"}`}
    >
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 ${danger ? "border-bad/60 bg-badbg" : "border-ink bg-paper"} transition-transform group-hover:-rotate-3`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-tight">{label}</span>
        {note && <span className="mt-0.5 block text-[13px] leading-snug text-mute">{note}</span>}
      </span>
    </button>
  );
}
